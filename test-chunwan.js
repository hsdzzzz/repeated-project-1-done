const data = {"message":"春晚设备都是怎么连的 我要尽量全面一些的具体方案 不要一个大概","context":"","stream":false};
fetch('http://localhost:3002/agent/chat', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data)})
.then(r=>r.json())
.then(d=>{
  console.log('answer length:', d.answer?.length);
  console.log('answer:', d.answer);
})
