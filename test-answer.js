const data = {"message":"邓紫棋演唱会","context":"","stream":false};
fetch('http://localhost:3002/agent/chat', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data)})
.then(r=>r.json())
.then(d=>{
  console.log('answer length:', d.answer?.length);
  console.log('=== ANSWER ===');
  console.log(d.answer);
})
