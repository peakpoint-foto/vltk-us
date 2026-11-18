// Passed directly to Playwright addInitScript; must have no module-scope dependencies.
export function installBaselineObservers() {
  window.baselineVitals={lcp:null,cls:0};
  let sessionStart=0,lastShift=-Infinity,sessionValue=0;
  new PerformanceObserver(list=>{for(const e of list.getEntries())window.baselineVitals.lcp=e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
  new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput){
    if(e.startTime-lastShift<1000&&e.startTime-sessionStart<5000)sessionValue+=e.value;
    else {sessionStart=e.startTime;sessionValue=e.value;}
    lastShift=e.startTime;window.baselineVitals.cls=Math.max(window.baselineVitals.cls,sessionValue);
  }}).observe({type:'layout-shift',buffered:true});
}
