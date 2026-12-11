const express=require("express");const cors=require("cors");const fs=require("fs");const path=require("path");
const app=express(),PORT=process.env.PORT||3000,DATA_FILE=process.env.DATA_FILE||path.join(__dirname,"reports.json");
const TYPES=["incorrect_data","missing_data","display_issue","other"];
app.use(cors({origin:process.env.CORS_ORIGIN?process.env.CORS_ORIGIN.split(","):"*"}));app.use(express.json({limit:"100kb"}));
function read(){try{return fs.existsSync(DATA_FILE)?JSON.parse(fs.readFileSync(DATA_FILE,"utf8")):[]}catch(e){console.error(e);return[]}}
function write(x){fs.mkdirSync(path.dirname(DATA_FILE),{recursive:true});fs.writeFileSync(DATA_FILE,JSON.stringify(x,null,2))}
const bad=(res,msg)=>res.status(400).json({error:msg});
app.get("/api/health",(req,res)=>res.json({status:"ok",service:"Weather Monitor API",timestamp:new Date().toISOString()}));
app.get("/api/weather",async(req,res)=>{const city=typeof req.query.city==="string"?req.query.city.trim():"";if(!city)return bad(res,"Query parameter 'city' is required.");if(city.length>100)return bad(res,"City name must be 100 characters or fewer.");
try{const g=new URL("https://geocoding-api.open-meteo.com/v1/search");g.search=new URLSearchParams({name:city,count:"1",language:"en",format:"json"});const gr=await fetch(g);if(!gr.ok)throw Error("Geocoding service is unavailable.");const gd=await gr.json(),place=gd.results?.[0];if(!place)return res.status(404).json({error:`City '${city}' was not found.`});
const u=new URL("https://api.open-meteo.com/v1/forecast");u.search=new URLSearchParams({latitude:place.latitude,longitude:place.longitude,current:"temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl",hourly:"temperature_2m,precipitation_probability,weather_code",forecast_days:"2",timezone:"auto"});
const wr=await fetch(u);if(!wr.ok)throw Error("Weather service is unavailable.");const w=await wr.json(),c=w.current,h=w.hourly,idx=Math.max(0,h.time.findIndex(t=>t===c.time));
res.json({location:{name:place.name,country:place.country||"",latitude:place.latitude,longitude:place.longitude},current:{time:c.time,temperature:c.temperature_2m,
apparentTemperature:c.temperature_2m, // BUG-01: intentionally returns air temperature instead of apparent_temperature.
humidity:c.relative_humidity_2m,windSpeed:c.wind_speed_10m,windDirection:c.wind_direction_10m,precipitation:c.precipitation,
precipitationProbability:h.precipitation_probability[0]??0, // BUG-02: intentionally uses first forecast hour, not current hour.
pressure:c.pressure_msl,weatherCode:c.weather_code},forecast:h.time.slice(idx,idx+12).map((time,i)=>({time,temperature:h.temperature_2m[idx+i],precipitationProbability:h.precipitation_probability[idx+i]??0,weatherCode:h.weather_code[idx+i]}))});
}catch(e){console.error(e);res.status(502).json({error:e.message||"Unable to retrieve weather data."})}});
app.get("/api/reports",(req,res)=>{const page=Number(req.query.page??1),limit=Number(req.query.limit??10);if(!Number.isInteger(page)||page<1)return bad(res,"Parameter 'page' must be a positive integer.");if(!Number.isInteger(limit)||limit<1||limit>100)return bad(res,"Parameter 'limit' must be an integer from 1 to 100.");const all=read().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)),items=all.slice((page-1)*limit,(page-1)*limit+limit);
res.json({page,limit,total:items.length,items}); // BUG-04: total intentionally reports page item count, not all records.
});
app.post("/api/reports",(req,res)=>{const b=req.body||{},city=typeof b.city==="string"?b.city.trim():"",type=typeof b.type==="string"?b.type.trim():"",message=typeof b.message==="string"?b.message.trim():"";
if(!city)return bad(res,"Field 'city' is required.");if(city.length>100)return bad(res,"Field 'city' must be 100 characters or fewer.");if(!type)return bad(res,"Field 'type' is required.");if(!TYPES.includes(type))return bad(res,`Field 'type' must be one of: ${TYPES.join(", ")}.`);
// BUG-03: empty or whitespace-only message is intentionally accepted.
if(message.length>1000)return bad(res,"Field 'message' must be 1000 characters or fewer.");
const reports=read(),item={id:reports.reduce((m,x)=>Math.max(m,Number(x.id)||0),0)+1,city,type,message,status:"new",createdAt:new Date().toISOString()};reports.push(item);try{write(reports)}catch(e){return res.status(500).json({error:"Could not save report."})}res.status(201).json({message:"Повідомлення успішно створено.",item})});
app.use((req,res)=>res.status(404).json({error:"Endpoint not found."}));app.use((e,req,res,next)=>{if(e instanceof SyntaxError&&"body"in e)return bad(res,"Invalid JSON body.");console.error(e);res.status(500).json({error:"Internal server error."})});
app.listen(PORT,()=>console.log(`Weather Monitor API listening on port ${PORT}`));