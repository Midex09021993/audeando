import type { DeviceAdapter, ConnectionOptions, ControlValue, OscMessage } from "../types";
export const XR12_DESCRIPTOR = { id:"behringer-xr12",manufacturer:"Behringer",model:"XR12",family:"midas-behringer",protocol:"OSC",transport:"native",defaultPort:10024,discovery:"manual",capabilities:["fader","mute","solo","pan","gain","phantom","eq","gate","compressor","send","scene"] } as const;
const channelNumber=(id:string)=>{const m=id.match(/^(?:input:|usb:)?(\d{1,2})$/);if(!m)throw new Error(`Invalid XR12 channel id: ${id}`);const n=Number(m[1]);if(n<1||n>18)throw new Error("XR12 channel must be 1–18");return String(n).padStart(2,"0");};
const clamp=(v:number,min=0,max=1)=>Math.max(min,Math.min(max,v));
export class XR12Adapter implements DeviceAdapter {
 readonly descriptor=XR12_DESCRIPTOR;
 async connect(_options:ConnectionOptions):Promise<void>{} async disconnect():Promise<void>{} async readOnlyProbe():Promise<boolean>{return false;}
 encodeControl(c:ControlValue):readonly OscMessage[]{const ch=channelNumber(c.channel),root=`/ch/${ch}/mix`;switch(c.control){
 case "fader":if(typeof c.value!=="number")throw new Error("Fader value must be numeric");return [{address:`${root}/fader`,args:[clamp(c.value)]}];
 case "mute":return [{address:`${root}/on`,args:[c.value===true?0:1]}];
 case "solo":return [{address:`/ch/${ch}/solo`,args:[c.value===true?1:0]}];
 case "pan":if(typeof c.value!=="number")throw new Error("Pan/balance value must be numeric");return [{address:`${root}/pan`,args:[clamp(c.value)]}];
 case "gain":if(typeof c.value!=="number")throw new Error("Gain must be numeric");return [{address:`/headamp/${ch}/gain`,args:[c.value]}];
 case "phantom":return [{address:`/headamp/${ch}/phantom`,args:[c.value===true?1:0]}];
 default:throw new Error(`XR12 adapter: control not mapped (${c.control})`);
 }}
 decodeMessage(m:OscMessage):ControlValue|null{const x=m.address.match(/^\/ch\/(\d{2})\/(?:mix\/(fader|on|pan)|solo)$/);if(!x||!m.args.length)return null;const n=Number(x[1]),ctrl: "solo" | "mute" | "fader" | "pan" = x[2]===undefined?"solo":x[2]==="on"?"mute":x[2] as "fader" | "pan",raw=m.args[0];const value=ctrl==="mute"?raw===0||raw===false:ctrl==="solo"?raw===1||raw===true:raw;return {channel:n===17?"usb:17":`input:${n}`,control:ctrl,value};}
}