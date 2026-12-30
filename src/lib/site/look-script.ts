export const LOOK_STORAGE = "platform-look";

/** Runs before the page is drawn: puts back the colours and fonts of the last visit. */
export const LOOK_SCRIPT = `try{var c=JSON.parse(localStorage.getItem("${LOOK_STORAGE}")||"{}").css||{};for(var k in c)if(k.slice(0,2)==="--")document.documentElement.style.setProperty(k,String(c[k]))}catch(e){}`;
