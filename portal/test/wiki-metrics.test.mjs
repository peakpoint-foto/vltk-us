import test from 'node:test';
import assert from 'node:assert/strict';
import { installBaselineObservers } from '../../tools/wiki/browser-metrics.mjs';

test('CLS starts at first shift, splits session gaps, ignores recent input',()=>{
  const previousWindow=globalThis.window,previousObserver=globalThis.PerformanceObserver;
  const callbacks=new Map();
  try {
    globalThis.window={};
    globalThis.PerformanceObserver=class { constructor(callback){this.callback=callback;}observe({type}){callbacks.set(type,this.callback);} };
    installBaselineObservers();
    const shift=(startTime,value=0.1,hadRecentInput=false)=>callbacks.get('layout-shift')({getEntries:()=>[{startTime,value,hadRecentInput}]});
    for(const time of [500,1300,2100,2900,3700,4500,5300])shift(time);
    assert.ok(Math.abs(window.baselineVitals.cls-0.7)<1e-9);
    shift(7000,0.3);assert.ok(Math.abs(window.baselineVitals.cls-0.7)<1e-9);
    shift(7500,2,true);assert.ok(Math.abs(window.baselineVitals.cls-0.7)<1e-9);
    shift(7800,0.5);assert.equal(window.baselineVitals.cls,0.8);
    shift(8600,0.1);shift(9400,0.1);shift(10200,0.1);shift(11000,0.1);shift(11800,0.1);shift(12600,0.1);
    assert.ok(window.baselineVitals.cls<1.4); // split when window exceeds 5 seconds
    callbacks.get('largest-contentful-paint')({getEntries:()=>[{startTime:100},{startTime:200}]});
    assert.equal(window.baselineVitals.lcp,200);
  } finally {globalThis.window=previousWindow;globalThis.PerformanceObserver=previousObserver;}
});
