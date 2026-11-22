import test from 'node:test';
import assert from 'node:assert/strict';
import {runSelectorLogout} from '../../src/game/logout-selector.js';
test('selector consumes failed logout, displays a retry message and leaves sign-in state alone',async()=>{
  const identity={ten:'fixture'},net={me:identity,logout:async()=>{throw Error('Không kết nối');}},button={disabled:false};let message='',login=0;
  await assert.doesNotReject(runSelectorLogout({net,button,onSuccess:()=>login++,showError:text=>message=text}));
  assert.equal(net.me,identity);assert.equal(login,0);assert.match(message,/Chưa đăng xuất.*Không kết nối/);assert.equal(button.disabled,false);
});
test('selector disables duplicate clicks and transitions only after confirmed logout',async()=>{
  let finish,calls=0,login=0;const button={disabled:false},net={logout:()=>{calls++;return new Promise(resolve=>finish=resolve);}},options={net,button,onSuccess:()=>login++,showError:()=>assert.fail('No error expected')};
  const pending=runSelectorLogout(options);assert.equal(button.disabled,true);assert.equal(login,0);await runSelectorLogout(options);assert.equal(calls,1);
  finish();await pending;assert.equal(login,1);assert.equal(button.disabled,false);
});
test('selector tolerates a removed button and uses a plain fallback for unknown failures',async()=>{
  let calls=0,message='';await runSelectorLogout({net:{logout:()=>calls++},button:null});assert.equal(calls,0);
  await runSelectorLogout({net:{logout:async()=>{throw null;}},button:{disabled:false},showError:text=>message=text});assert.match(message,/Vui lòng thử lại/);
});
