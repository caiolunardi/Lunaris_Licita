import {createController} from "./session.mjs";
const dispatch=createController({chrome});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 dispatch(message,sender).then(respond,()=>respond({ok:false,error:"unavailable"}));
 return true;
});
