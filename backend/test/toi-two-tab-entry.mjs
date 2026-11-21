// Entry bọc DB cho fixture Playwright: mô phỏng wrapper của `envNT` (backend/src/nguyentu.js)
// để `env.DB.raw` tồn tại như trên Workers thật. Không dùng cho production.
import worker from '../src/index.js';
export {Phong} from '../src/index.js';
export {PveWorld} from '../src/phong/pve-world.js';

const wrap=db=>({
  prepare:sql=>db.prepare(sql),
  batch:list=>db.batch(list),
  exec:sql=>db.exec(sql),
  raw:db,
  _ver:new Map(),
});

export default {
  fetch:(request,env,ctx)=>worker.fetch(request,{...env,DB:wrap(env.DB)},ctx),
};
