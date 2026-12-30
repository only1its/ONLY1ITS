// Nobody may show this site inside their own page: a fake page around it could steal clicks
if(self!==top){let own=false;try{own=top.location.origin===location.origin}catch{}
  if(!own){stop();document.documentElement.innerHTML='<body style="background:#08050b;color:#fff;font:18px sans-serif;padding:24px"><a href="https://only1its.com/" target="_top" style="color:#fff">Open only1its.com</a></body>'}}
