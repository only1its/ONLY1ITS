// ONLY1ITS intro film: 23 moving pictures, then the logo lands on the page
{
const HEAD=`#version 300 es
precision highp float;precision highp int;
uniform vec2 R,P;uniform float T,K,S;uniform sampler2D A,B,G;out vec4 o;
float h1(vec2 p){uvec2 q=uvec2(ivec2(floor(p)))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;n*=2246822519u;n^=n>>13;return float(n)/4294967295.;}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+vec2(71,193)));}
float ns(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 pic(vec2 u,float l){return textureLod(A,u,l).rgb;}
float mark(vec2 p){return lum(textureLod(B,p*.5*vec2(1,-1)+.5,1.).rgb)*step(max(abs(p.x),abs(p.y)),.99);}
float seg(vec2 p,vec2 a,vec2 b){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}
vec3 neon(vec2 u){float t=T*.25;vec3 c=vec3(.05,.01,.06);
c+=vec3(1.,.1,.2)*exp(-3.*length(u-vec2(sin(t)*.8,cos(t*1.3)*.5)));c+=vec3(.6,.2,1.)*exp(-3.*length(u-vec2(cos(t*.8)*1.2,sin(t)*.6)));
c+=vec3(1.,.25,.6)*exp(-4.*length(u+vec2(cos(t*1.1)*1.1,sin(t*.7)*.7)));return c+vec3(.05,.6,.9)*exp(-4.*length(u+vec2(sin(t*.9)*1.3,cos(t)*.5)));}
`,TAIL=`
void main(){vec2 u=gl_FragCoord.xy/R,p=(gl_FragCoord.xy*2.-R)/R.y;vec3 c=max(scene(u,p,gl_FragCoord.xy/S),0.);
float l=dot(pow(c,vec3(2.2)),vec3(.2126,.7152,.0722))+1e-5;c*=pow(K*(1.-exp(-l/K))/l,1./2.2);o=vec4(c,1);}`;
const W={
'High motion':`vec3 scene(vec2 u,vec2 p,vec2 x){p-=vec2(.25*sin(T*.4),.15*cos(T*.5));float r=length(p),a=atan(p.y,p.x)/6.28318+.5;vec3 c=vec3(.05,.01,.03);
for(int i=0;i<4;i++){float n=46.+34.*float(i),q=a*n,id=floor(q),h=h1(vec2(id,i)),z=fract(h*9.+T*(.35+h*.7)),d=pow(z,2.2)*2.6-r;
float s=step(0.,d)*exp(-d*3.5/(z+.05))*smoothstep(.5,.1,abs(fract(q)-.5));c+=s*z*1.5*(h<.6?vec3(1.,.13,.2):h<.85?vec3(1.,.5,.6):vec3(.2,.8,1.));}return c;}`,
'Thermal gradients':`vec3 scene(vec2 u,vec2 p,vec2 x){vec2 w=p*.8+vec2(fbm(p+T*.12),fbm(p-T*.1+5.))*1.1;float f=fbm(w+T*.06)*1.25-.12+.28*exp(-5.*dot(p-P,p-P));f+=(h1(x+floor(T*20.)*17.)-.5)*.03;
vec3 c=mix(vec3(.02,.01,.1),vec3(.25,.02,.5),smoothstep(.1,.36,f));c=mix(c,vec3(.85,.05,.25),smoothstep(.34,.54,f));c=mix(c,vec3(1.,.45,.05),smoothstep(.52,.7,f));return mix(c,vec3(1.,.93,.5),smoothstep(.68,.9,f));}`,
'Impressionist painting':`vec3 base(vec2 p){float y=p.y+.08*sin(p.x*2.);vec3 c=mix(vec3(.95,.42,.2),vec3(.1,.16,.42),smoothstep(-.1,1.,y));c+=vec3(1.,.6,.2)*exp(-5.*length(p-vec2(.5,.2)));
c=mix(c,vec3(.35,.2,.45),smoothstep(.02,-.02,p.y-.1-.22*ns(vec2(p.x*1.8,3.))));if(p.y<-.1){float w=ns(vec2(p.x*3.,p.y*16.+T*.6));c=mix(vec3(.05,.13,.3),vec3(.18,.35,.5),w)+vec3(1.,.45,.1)*exp(-6.*abs(p.x-.5+.2*(w-.5)))*step(.45,w)*.8;}return c;}
vec3 scene(vec2 u,vec2 p,vec2 x){vec3 c=base(p);for(int l=0;l<3;l++){float z=9.+7.*float(l);vec2 q=p*z,ib=floor(q);for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 id=ib+vec2(i,j),h=h2(id+float(l)*31.),m=id+.5+(h-.5)*.9;
float a=(m.y/z<-.1?0.:3.*ns(m/z*1.5+T*.05))+(h.x-.5)*.7;vec2 d=rot(a)*(q-m);float e=length(d*vec2(.85,2.7)),b=smoothstep(.95,.7,e+.25*ns(d*vec2(2.,14.)+h*40.));vec3 k=base(m/z)*(.75+.5*h.y)+(h.x-.5)*.12;c=mix(c,k*(.86+.28*ns(d*vec2(1.5,16.)+9.)),b);}}return c;}`,
'Fluted glass':`vec3 scene(vec2 u,vec2 p,vec2 x){float w=52.,f=fract(x.x/w)-.5;vec2 q=p;q.x+=f*1.1;q.y+=f*f*.5;vec3 c=neon(q)*1.05;c.r=neon(q+vec2(.05*f,0)).r*1.05;c*=.55+.75*sqrt(1.-3.4*f*f);return c+vec3(.35,.3,.4)*pow(max(0.,1.-abs(f+.3)*9.),3.)*.5;}`,
'ASCII art':`vec3 scene(vec2 u,vec2 p,vec2 x){vec2 z=vec2(11.,17.),id=floor(x/z),f=fract(x/z),m=((id+.5)*z*S*2.-R)/R.y;float v=mark(m/1.05+vec2(.04*sin(T*.6),0)),w=.32+.3*sin(m.x*3.+T*1.1+3.*fbm(m*1.5+T*.15))*sin(m.y*4.-T*.7);v=max(v*1.8,w*1.15);v=clamp(v+(h1(id+floor(T*6.)*7.)-.5)*.12,0.,.99);
float g=floor(v*12.);vec2 a=vec2((g+.15+f.x*.7)/16.,(1.-f.y)*.25);return vec3(.03,.02,.05)+vec3(.12,.02,.06)*v+texture(G,a).r*1.5*mix(vec3(.6,.1,.2),mix(vec3(1.,.25,.35),vec3(.3,.9,1.),smoothstep(-1.2,1.4,m.x)),v);}`,
'Water caustics':`float wo(vec2 p){vec2 i=floor(p),f=p-i;float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),h=h2(i+g);g+=.5+.45*sin(T*.9+6.28*h)-f;d=min(d,dot(g,g));}return sqrt(d);}
vec3 scene(vec2 u,vec2 p,vec2 x){vec2 q=p*2.1+vec2(ns(p*2.+T*.3),ns(p*2.-T*.3+9.))*.7;float r=length(p-P);q+=normalize(p-P+.001)*sin(r*22.-T*5.)*.06*exp(-r*3.);float a=wo(q),b=wo(q*1.45+4.),c=pow(a*b*1.55,1.7);return mix(vec3(0.,.07,.15),vec3(.02,.22,.32),u.y)+vec3(.35,.95,1.)*c*1.5;}`,
'Grainy gradient':`vec3 scene(vec2 u,vec2 p,vec2 x){vec2 q=p+.35*vec2(sin(p.y*2.+T*.35),cos(p.x*1.6-T*.3));vec3 c=neon(q);float g=h1(x*1.0+floor(T*14.)*31.)-.5;return c*(1.+g*1.1)+g*.09;}`,
'Blueprint grid':`float ln(float d){return smoothstep(1.6,.4,abs(d));}
vec3 scene(vec2 u,vec2 p,vec2 x){vec2 y=x+vec2(T*8.,T*5.),a=abs(fract(y/24.-.5)-.5)*24.,b=abs(fract(y/120.-.5)-.5)*120.;float g=max(ln(a.x),ln(a.y))*.16+max(ln(b.x),ln(b.y))*.3,z=R.y/S*.5,e=0.,t=mod(T*.16,1.6);
vec2 q=p*z;float an=atan(p.y,p.x)/6.28318+.5;for(int i=1;i<5;i++){float r=z*(.2*float(i)+.04);e+=ln(length(q)-r)*step(an,fract(t+float(i)*.21)*1.25);}
vec2 v=p*1.5;float o1=min(min(seg(v,vec2(-.28,.32),vec2(.06,.6)),seg(v,vec2(.06,.6),vec2(.06,-.6))),seg(v,vec2(-.28,-.6),vec2(.4,-.6)))*z/1.5;e+=ln(o1-15.)*step(v.y,-.8+fract(t*.625)*2.4)*1.2;
e+=(ln(q.x)+ln(q.y))*step(.4,fract((q.x+q.y)/22.))*.7+ln((q.x-q.y)*.707)*.3;return vec3(.015,.1,.26)*(1.-.35*length(p)*.6)+vec3(.45,.75,1.)*(g+e*.75);}`,
'Grass':`vec3 scene(vec2 u,vec2 p,vec2 x){vec3 c=vec3(.01,.04,.02);float rh=26.,r0=floor(x.y/rh);for(int j=0;j<7;j++){float r=r0+2.-float(j)+1.;float by=(r-3.)*rh,sc=1.;for(int i=-1;i<2;i++){float w=8.,id=floor(x.x/w)+float(i),h=h1(vec2(id,r)),k=h1(vec2(id,r+90.));
float hh=60.+46.*h,t=(x.y-by-h*20.)/hh;if(t<0.||t>1.)continue;float wind=(ns(vec2(id*w*.006-T*.9,r*.16))-.35)*26.+4.*sin(T*3.+h*6.);float cx=(id+.5+(k-.5)*.8)*w+wind*t*t*(.6+k*.6),d=abs(x.x-cx),wd=3.6*(1.-t)+.4;
float m=smoothstep(wd+.7,wd-.7,d);vec3 g=mix(vec3(.01,.1,.03),mix(vec3(.2,.75,.12),vec3(.5,.95,.2),k),t*t*.9+.06)*(.7+.5*ns(vec2(id*w*.006-T*.9,r*.16)))*(1.-.25*smoothstep(0.,wd,x.x-cx));c=mix(c,g,m);}}return c;}`,
'Halftone':`float dots(vec2 x,float a,float s,float ph){vec2 q=rot(a)*x/s,id=floor(q)+.5,c=(id*s)*rot(a);vec2 m=(c*S*2.-R)/R.y;float v=max(mark(m/1.15+vec2(.05*sin(T*.5+ph),0)),.2+.5*fbm(m*1.3+vec2(T*.12+ph,ph)));return smoothstep(.06,-.06,length(q-id)-.62*sqrt(v*.95));}
vec3 scene(vec2 u,vec2 p,vec2 x){return vec3(.03,.01,.04)+vec3(.95,.07,.16)*dots(x,.26,11.,0.)+vec3(.02,.3,.5)*dots(x,1.31,11.,1.7)*.4;}`,
'Felt':`float fib(vec2 x){float s=0.;for(int i=0;i<6;i++){vec2 q=rot(float(i)*1.13+.4)*x+float(i)*57.;q.y+=6.*ns(q*.03);s+=smoothstep(.55,1.,1.-abs(2.*ns(q*vec2(.05,.62))-1.));}return s/6.;}
vec3 scene(vec2 u,vec2 p,vec2 x){float a=fib(x),b=fib(x+vec2(1.6,-1.6)),l=.72+.5*exp(-1.6*length(p-vec2(1.2*sin(T*.5),.6*cos(T*.4))));vec3 c=mix(vec3(.38,.02,.07),vec3(.72,.08,.15),a*1.5+.35*fbm(x*.02))*l*(1.+(a-b)*2.4);
vec2 q=x+vec2(0,9.*sin(x.x*.006+T*.4));float row=abs(mod(q.y,190.)-95.),st=fract((x.x-T*26.)/26.);float m=smoothstep(3.4,2.,row)*smoothstep(.0,.08,st)*smoothstep(.62,.54,st);c*=1.-.45*smoothstep(9.,2.,row);return mix(c,vec3(.95,.8,.75)*(.8+.3*sin(x.x*1.4+x.y)),m);}`,
'Dot matrix':`vec3 scene(vec2 u,vec2 p,vec2 x){float s=9.;vec2 id=floor(x/s),f=fract(x/s)-.5,m=((id+.5)*s*S*2.-R)/R.y;float row=floor((m.y+1.)/.5),dir=mod(row,2.)<1.?1.:-1.;vec2 q=vec2(fract((m.x*dir*dir+T*.28*dir)/2.4+row*.37),fract((m.y+1.)/.5));float v=textureLod(G,vec2(q.x,1.-q.y*.72-.02),1.).r;
float w=.14+.14*sin(length(m-P)*9.-T*3.);v=max(v*(.75+.25*sin(T*2.+row)),w);float d=smoothstep(.42,.3,length(f)),gl=exp(-9.*dot(f,f));vec3 k=mod(row,2.)<1.?vec3(1.,.16,.2):vec3(.15,.8,1.);return vec3(.02,.02,.03)+d*(vec3(.06,.05,.07)+k*v*1.2)+k*v*v*gl*.35;}`,
'Cloudy sky':`vec3 scene(vec2 u,vec2 p,vec2 x){vec2 q=vec2(p.x,p.y*1.7)*.75+vec2(T*.05,0);float w=fbm(q*1.4+T*.03),d=fbm(q*1.6+w*.9),e=fbm(q*1.6+w*.9+vec2(.09,.16)),m=smoothstep(.38,.72,d);vec3 s=mix(vec3(.5,.22,.42),vec3(.05,.12,.36),u.y);s+=vec3(1.,.5,.4)*.35*exp(-2.5*length(p-vec2(.9,-.5)));
vec3 c=mix(s,mix(vec3(.3,.22,.42),vec3(1.,.78,.78),clamp(.5+(d-e)*3.4,0.,1.)),m*.92);vec2 z=x/3.;float st=step(.9985,h1(z))*(1.-m)*u.y;return c+st*(.5+.5*sin(T*3.+h1(floor(z))*30.));}`,
'Dithered image':`float by(vec2 a){a=floor(mod(a,2.));return a.x*2.+a.y*3.-a.x*a.y*4.;}
vec3 scene(vec2 u,vec2 p,vec2 x){float s=3.;vec2 id=floor(x/s),m=(id+.5)*s*S/R;float a=R.x/R.y;vec2 q=(m-.5)*vec2(min(1.,a*.5),min(1.,2./a))*(.9+.08*sin(T*.3))+vec2(.5+T*.018,.5+.04*sin(T*.4));float v=lum(pic(vec2(q.x,1.-q.y),1.))*1.25+.05*sin(m.y*9.+T*2.),b=(by(id)*16.+by(floor(id/2.))*4.+by(floor(id/4.)))/64.;
float l=floor(v*3.+b);return l<1.?vec3(.04,.01,.05):l<2.?vec3(.5,.03,.16):l<3.?vec3(1.,.27,.3):vec3(1.,.86,.72);}`,
'Paper':`vec3 fac(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.;vec2 n=vec2(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),h=h2(i+g);vec2 d=g+h-f;float e=dot(d,d);if(e<a){b=a;a=e;n=h2(i+g+33.)-.5+d*.35;}else b=min(b,e);}return vec3(n,sqrt(b)-sqrt(a));}
vec3 scene(vec2 u,vec2 p,vec2 x){vec2 q=p*1.3+vec2(ns(p*3.),ns(p*3.+7.))*.35;float t=T*.5,l=.6;vec2 d=vec2(cos(t),sin(t));for(int i=0;i<3;i++){float f=float(i);vec3 k=fac(rot(f*.9)*q*(1.+f*1.3)+f*11.);l+=dot(k.xy,d)*.42/(1.+f*.6)+.07*smoothstep(.05,.0,k.z)*sin(t+f*2.);}
l+=.1*(fbm(x*.09)-.5)+.07*(h1(x)-.5)-.1*smoothstep(.8,.88,ns(rot(.6)*x*vec2(.04,.6)));return vec3(.93,.84,.74)*max(l,.05)*.85;}`,
'Lens distortion':`vec3 wall(vec2 x,vec2 u){float r=floor(x.y/32.);vec2 b=vec2(x.x+mod(r,2.)*60.,x.y),f=vec2(mod(b.x,120.),mod(b.y,32.));float id=h1(vec2(floor(b.x/120.),r));float m=smoothstep(0.,3.,min(min(f.x,120.-f.x),min(f.y,32.-f.y)));
vec3 g=vec3(.09,.05,.09)+vec3(.95,.12,.18)*exp(-7.*dot(u-vec2(.5,.58),u-vec2(.5,.58)))+vec3(.16,.75,.08)*exp(-16.*dot(u-vec2(.1,.55),u-vec2(.1,.55)))+vec3(.5,.28,1.)*exp(-14.*dot(u-vec2(.9,.55),u-vec2(.9,.55)));return g*(.55+.35*id+.12*ns(x*.35))*m*(1.+.6*smoothstep(26.,30.,f.y));}
vec3 scene(vec2 u,vec2 p,vec2 x){vec2 c=vec2(1.15*sin(T*.45),.45*sin(T*.8)),d=p-c,e=p-P;float r=length(d)/.62,s=length(e)/.42;vec2 k=vec2(0);float hi=0.;
if(r<1.){k-=d*(1.-r*r)*.62;hi+=pow(r,9.)*.35;}else k+=d*.05/(r*r*r);if(s<1.){k-=e*(1.-s*s)*.6;hi+=pow(s,9.)*.3;}vec2 y=k*R.y*.5/S,v=k*vec2(R.y/R.x,1.)*.5;vec3 o=vec3(wall(x+y*1.12,u+v).r,wall(x+y,u+v).g,wall(x+y*.88,u+v).b);return o+hi*vec3(1.,.55,.65);}`,
'Noise texture':`vec3 scene(vec2 u,vec2 p,vec2 x){vec2 q=p*1.6;float a=fbm(q+vec2(T*.12,-T*.07)),b=fbm(q*1.7+a*2.6+T*.1),c=fbm(q*2.4+b*2.2);float g=h1(x+floor(T*18.)*13.);float v=smoothstep(.25,.75,c)*(.6+.8*b);return mix(vec3(.05,.02,.06),vec3(.95,.2,.36),v*v)*(.55+.8*g)+vec3(.2,.1,.5)*a*.28;}`,
'Pixel mosaic':`vec3 scene(vec2 u,vec2 p,vec2 x){float s=30.;vec2 big=floor(x/(s*2.));if(h1(big+floor(T*.7+h1(big)*5.)*17.)>.62)s*=2.;else if(h1(big+floor(T*.6)*9.+40.)>.7)s*=.5;vec2 id=floor(x/s),f=fract(x/s),m=(id+.5)*s*S/R;float a=R.x/R.y;vec2 q=(m-.5)*vec2(min(1.,a*.5),min(1.,2./a))*.95+vec2(.5+T*.02,.5);vec3 c=pic(vec2(q.x,1.-q.y),4.);
c=mix(vec3(lum(c)),c,1.5)*(.85+.3*h1(id+7.))*(1.+.35*pow(max(0.,sin((id.x+id.y)*s*.006-T*1.4)),12.));float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*s;c*=smoothstep(.0,2.,e)*.9+.1;return c*(1.+.25*smoothstep(5.,2.,(1.-f.y)*s)-.2*smoothstep(5.,2.,f.y*s));}`,
'Monochrome landscape':`vec3 scene(vec2 u,vec2 p,vec2 x){float c=mix(.42,.1,u.y);float d=length(p-vec2(.75,.5));c+=.6*smoothstep(.17,.16,d)+.22*exp(-4.*d);c+=.1*fbm(vec2(p.x*1.2+T*.05,p.y*4.));for(int i=0;i<6;i++){float f=float(i),z=.7+f*.45,y=.42-f*.22+(.62-f*.05)*(fbm(vec2(p.x*z+T*.02*(1.+f*f*.35)+f*13.,f*3.))-.5);
if(i>3)y+=.05*pow(abs(fract((p.x+T*.02*(1.+f*f*.35)/z)*9.)-.5)*2.,1.)*ns(vec2(p.x*9.,f));float m=smoothstep(.008,-.008,p.y-y);float s=mix(.36,.02,f/5.)+.2*exp(-6.*max(0.,y-p.y))*(1.-f/6.)*.3+.16*smoothstep(0.,.55,y-p.y)*(1.-f/5.);c=mix(c,s,m);}return vec3(c)*(.94+.12*h1(x+floor(T*12.)));}`,
'Topographic lines':`vec3 scene(vec2 u,vec2 p,vec2 x){float h=fbm(p*1.05+vec2(T*.035,T*.02))+.22*exp(-5.*dot(p-P,p-P))+.03*sin(T*.5),l=h*22.,w=fwidth(l)+1e-4,a=abs(fract(l-.5)-.5)/w,i=floor(l+.5),b=mod(i,5.)<.5?1.:0.;float k=smoothstep(1.1+b*.9,.2+b*.6,a);vec3 g=mix(vec3(.05,.35,.4),vec3(1.,.3,.35),smoothstep(.3,.7,h));return mix(vec3(.02,.03,.05),vec3(.12,.03,.07),smoothstep(.3,.75,h))+g*k*(.5+.6*b)*(.75+.45*sin(l*.6-T*1.5));}`,
'Blurred photos':`vec3 scene(vec2 u,vec2 p,vec2 x){float a=R.x/R.y;vec2 q=(u-.5)*vec2(min(1.,a*.5),min(1.,2./a))*.85;q=rot(.12*sin(T*.2))*q+vec2(.5+T*.02,.5+.05*sin(T*.3));q.y=1.-q.y;vec3 c=vec3(0);for(int i=0;i<14;i++){float f=float(i),r=sqrt((f+.5)/14.)*.075;c+=pic(q+r*vec2(cos(f*2.4),sin(f*2.4)),4.5);}c/=14.;c=mix(vec3(lum(c)),c,1.7);
for(int i=0;i<9;i++){vec2 h=h2(vec2(i,3));vec2 m=vec2((h.x*2.-1.)*a+.15*sin(T*.3+h.y*9.),mod(h.y*2.4+T*.05*(1.+h.x),2.4)-1.2);float r=.07+.1*h.x,d=length(p-m);c+=(h.y<.5?vec3(1.,.3,.4):vec3(.6,.4,1.))*(smoothstep(r,r-.02,d)*.12+smoothstep(.02,.0,abs(d-r+.012))*.08);}return c;}`,
'Stippled gradient':`vec3 scene(vec2 u,vec2 p,vec2 x){vec3 c=vec3(.03,.015,.045);float f=.5+.5*sin(p.x*1.3-p.y*1.1+T*.5+2.2*fbm(p*.9+T*.08));vec3 k=mix(vec3(1.,.16,.3),mix(vec3(.75,.4,1.),vec3(.3,.9,1.),smoothstep(-.3,1.3,p.x)),smoothstep(-1.2,1.,p.x+p.y*.4));
for(int i=0;i<3;i++){float s=5.+float(i)*2.;vec2 q=(rot(float(i)*.9+.2)*x)/s,id=floor(q),h=h2(id+float(i)*77.);float r=.12+.17*f,d=length(q-id-.3-.4*h);c=mix(c,k*(.55+.6*h.y),step(h1(id+float(i)*13.+5.),pow(f,1.7)*.95)*smoothstep(r+.1,r,d));}return c;}`,
'Iridescent 3D':`float map(vec3 p){float d=9.;for(int i=0;i<5;i++){float f=float(i),t=T*.45+f*1.9;vec3 c=vec3(1.45*sin(t*.7+f),.62*cos(t+f*2.),.45*sin(t*1.2));float e=length(p-c)-(.42+.12*sin(f*3.));float h=max(.5-abs(d-e),0.)/.5;d=min(d,e)-h*h*.125;}return d+.03*sin(p.x*7.+T)*sin(p.y*7.-T)*sin(p.z*7.);}
vec3 scene(vec2 u,vec2 p,vec2 x){vec3 o3=vec3(0,0,3.2),d=normalize(vec3(p*.98,-2.6));float t=1.6,m=1.;for(int i=0;i<44;i++){m=map(o3+d*t);if(m<.004||t>5.)break;t+=m*.85;}vec3 bg=vec3(.05,.02,.08)+neon(p)*.16;if(t>5.||m>.05)return bg;vec3 q=o3+d*t;vec2 e=vec2(.004,-.004);
vec3 n=normalize(e.xyy*map(q+e.xyy)+e.yyx*map(q+e.yyx)+e.yxy*map(q+e.yxy)+e.xxx*map(q+e.xxx));float f=1.-max(0.,dot(n,-d));vec3 r=reflect(d,n),l=normalize(vec3(P*1.5,1.6));vec3 c=.5+.5*cos(6.283*(f*1.15+r.y*.35+T*.05+vec3(0.,.33,.62)));c*=.35+.75*f+.25*smoothstep(-.4,.9,r.y);return c+pow(max(0.,dot(r,l)),28.)*.9+pow(f,4.)*vec3(.9,.5,.9)*.5;}`
};
const VS='#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}';
const BEAT=.42,RED='#ff2b3d',GREEN='#53fc18',PURPLE='#a970ff',CYAN='#2bdcff',PINK='#ff3f9a';
// The film: picture, word on it, light around it
const SHOTS=[['High motion','O',RED],['Thermal gradients','N',PINK],['Halftone','L',RED],['Water caustics','Y',CYAN],['Iridescent 3D','1',RED],['Dithered image','1',RED],['Fluted glass','I',PURPLE],['Grass','T',GREEN],['Felt','S',RED],
['Pixel mosaic','STREAMS',PINK],['Dot matrix','ON KICK',GREEN],['Cloudy sky','AND',PURPLE],['Noise texture','TWITCH',PURPLE],['Blurred photos','CLIPS',RED],['Grainy gradient','SONGS',PINK],['Blueprint grid','GAMES',CYAN],['Paper','MERCH',RED],
['Topographic lines','MANY',CYAN],['Stippled gradient','STREAMS',PURPLE],['Impressionist painting','ONLY',RED],['ASCII art','1',RED],['Monochrome landscape','OF',CYAN],['Lens distortion','THESE',RED]];
const box=document.getElementById('intro'),cv=document.getElementById('film'),skip=document.getElementById('introSkip'),again=document.getElementById('replay');
const canvas=()=>document.createElement('canvas'),out=t=>t>=1?1:1-Math.pow(2,-10*t),clamp=t=>Math.max(0,Math.min(1,t));
let stopNow=null;
const finish=()=>{if(stopNow){stopNow();stopNow=null}if(box.open)box.close();try{sessionStorage.setItem('o1-intro','1')}catch{}window.o1introDone?.()};
box.addEventListener('cancel',e=>{e.preventDefault();finish()});skip.onclick=finish;

const play=()=>{
  const glc=canvas(),gl=glc.getContext('webgl2',{alpha:false,antialias:false,depth:false});if(!gl)return finish();
  box.classList.remove('on');if(!box.open)box.showModal();skip.focus({preventScroll:true});
  const x=cv.getContext('2d'),prev=canvas(),px=prev.getContext('2d'),ink=canvas(),ix=ink.getContext('2d'),shots=SHOTS.map((s,i)=>({fx:s[0],word:s[1],c:s[2],i,done:false}));
  const par=gl.getExtension('KHR_parallel_shader_compile'),touch=matchMedia('(pointer:coarse)').matches,progs={};let live=true,dead=false,shown=[];
  const shader=(t,s)=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);return h};
  const make=n=>{const p=gl.createProgram(),f=shader(gl.FRAGMENT_SHADER,HEAD+W[n]+TAIL);gl.attachShader(p,shader(gl.VERTEX_SHADER,VS));gl.attachShader(p,f);gl.linkProgram(p);progs[n]={p,f}};
  const ready=n=>{const q=progs[n];if(!q||q.bad)return null;if(q.u)return q;if(par&&!gl.getProgramParameter(q.p,par.COMPLETION_STATUS_KHR))return null;
    if(!gl.getProgramParameter(q.p,gl.LINK_STATUS)){q.bad=true;if(!dead)console.error('Intro '+n+': '+gl.getShaderInfoLog(q.f));return null}q.u={};for(const k of 'RPTKSABG')q.u[k]=gl.getUniformLocation(q.p,k);return q};
  glc.addEventListener('webglcontextlost',()=>{if(live){dead=true;finish()}});
  gl.bindVertexArray(gl.createVertexArray());
  const tex=(i,w,h,draw)=>{const c=canvas();c.width=w;c.height=h;const x=c.getContext('2d'),t=gl.createTexture();x.fillStyle='#000';x.fillRect(0,0,w,h);
    const put=()=>{if(!live)return;gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)};
    draw(x,put);put()};
  const image=(src,then)=>{const m=new Image();m.onload=()=>then(m);m.src=src};let logo=null;
  tex(0,1024,512,(x,put)=>{const g=x.createLinearGradient(0,0,1024,512);g.addColorStop(0,'#ff2b3d');g.addColorStop(.5,'#2a0a3a');g.addColorStop(1,'#2bdcff');x.fillStyle=g;x.fillRect(0,0,1024,512);
    ['tt1','ig1','tt3'].forEach((n,i)=>image('videos/'+n+'.jpg',m=>{const w=[342,341,341][i],l=[0,342,683][i],k=Math.max(w/m.width,512/m.height);x.save();x.beginPath();x.rect(l,0,w,512);x.clip();x.drawImage(m,l+(w-m.width*k)/2,(512-m.height*k)*.2,m.width*k,m.height*k);x.restore();put()}))});
  tex(1,512,512,(x,put)=>image('logo.webp',m=>{logo=m;x.drawImage(m,0,0,512,512);put()}));
  let letters=false;tex(2,1024,256,(x,put)=>{const paint=()=>{x.fillStyle='#000';x.fillRect(0,0,1024,256);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='700 58px Consolas,Menlo,monospace';[...' .:-~+=*1T%#'].forEach((c,i)=>x.fillText(c,i*64+32,34));x.font="italic 700 190px 'Chakra Petch',Impact,sans-serif";x.fillText('ONLY1ITS',500,168,900);put()};paint();
    (document.fonts?document.fonts.load("italic 700 100px 'Chakra Petch'",'ONLY1ITS'):Promise.resolve()).catch(()=>{}).then(()=>{letters=true;paint()})});

  let w=0,h=0,D=1,q=1;const size=()=>{D=Math.min(2,devicePixelRatio||1,Math.sqrt(3e6/(innerWidth*innerHeight)));w=Math.round(innerWidth*D);h=Math.round(innerHeight*D);for(const c of [cv,prev,ink])if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    q=Math.min(1.25,Math.sqrt((touch?.55e6:.9e6)/(innerWidth*innerHeight)));glc.width=Math.round(innerWidth*q);glc.height=Math.round(innerHeight*q)};size();
  const paint=(n,t,k)=>{const p=ready(n);if(!p)return false;const u=p.u;gl.viewport(0,0,glc.width,glc.height);gl.useProgram(p.p);gl.uniform2f(u.R,glc.width,glc.height);gl.uniform2f(u.P,Math.sin(t)*.7,Math.cos(t*1.3)*.3);gl.uniform1f(u.T,t);gl.uniform1f(u.K,k);gl.uniform1f(u.S,q);gl.uniform1i(u.A,0);gl.uniform1i(u.B,1);gl.uniform1i(u.G,2);gl.drawArrays(gl.TRIANGLES,0,3);return true};

  // Six ways to cut from one picture to the next. e goes from 0 to 1
  const path=(c,k,e)=>{const l=h*.36;c.beginPath();
    if(k===0||k===3){const a=-l+e*(w+2*l);c.moveTo(0,0);if(k===0){c.lineTo(a+l,0);c.lineTo(a-l,h);c.lineTo(-l*2,h);c.lineTo(-l*2,0)}else{c.moveTo(w-a-l,0);c.lineTo(w-a+l,h);c.lineTo(w+l*2,h);c.lineTo(w+l*2,0)}c.closePath()}
    else if(k===1){const n=6,s=(w+l)/n;for(let i=0;i<n;i++){const a=i*s,b=a+s*Math.min(1,e*1.02);c.moveTo(a,0);c.lineTo(b,0);c.lineTo(b-l,h);c.lineTo(a-l,h);c.closePath()}}
    else if(k===2){const r=e*(w+h)*.56;c.moveTo(w/2,h/2-r);c.lineTo(w/2+r,h/2);c.lineTo(w/2,h/2+r);c.lineTo(w/2-r,h/2);c.closePath()}
    else if(k===4){const n=5,s=h/n;for(let i=0;i<n;i++)c.rect(i%2?w-w*e:0,i*s-1,w*e,s+2)}
    else{const a=h/2*e,b=w*.12*(1-e);c.moveTo(0,h/2-a+b);c.lineTo(w,h/2-a-b);c.lineTo(w,h/2+a-b);c.lineTo(0,h/2+a+b);c.closePath()}};
  const word=(c,s,t)=>{c.font="italic 700 100px 'Chakra Petch',Impact,sans-serif";const m=c.measureText(s.word),big=s.word.length===1,k=Math.min((big?.62:.84)*w/m.width,(big?.92:.5)*h/72)*100,e=out(t/.3);
    c.font=`italic 700 ${k}px 'Chakra Petch',Impact,sans-serif`;c.textAlign='center';c.textBaseline='alphabetic';const f=(1+.45*(1-e))*(1+.07*t/BEAT),d=s.i%2?1:-1;
    c.translate(w/2+d*w*.22*(1-e),h/2);c.transform(1,0,d*.35*(1-e),1,0,0);c.scale(f,f);c.translate(-k*.02,k*.36);return k};
  const shot=(s,t,T)=>{const window_=s.i%2===0;if(!paint(s.fx,T+s.i*7,window_?.95:.5))return;
    x.save();path(x,s.i%6,out(t/.34));x.clip();x.drawImage(glc,0,0,w,h);x.fillStyle=window_?'#08050bb8':'#08050b4d';x.fillRect(0,0,w,h);
    x.save();const k=word(x,s,t);x.lineJoin='round';x.lineWidth=k*.05;const o=k*(.02+.09*(1-out(t/.3)));
    if(window_){x.strokeStyle=s.c;x.globalAlpha=.55;x.strokeText(s.word,-o,o*.4);x.globalAlpha=1;x.strokeStyle='#fff';x.lineWidth=k*.022;x.strokeText(s.word,0,0)}
    else{x.fillStyle='#08050b';for(let i=6;i>0;i--)x.fillText(s.word,o*.45*i,o*.45*i);x.strokeStyle=s.c;x.lineWidth=k*.035;x.strokeText(s.word,0,0);x.fillStyle='#fff';x.fillText(s.word,0,0)}x.restore();
    if(window_){ix.setTransform(1,0,0,1,0,0);ix.globalCompositeOperation='source-over';ix.clearRect(0,0,w,h);ix.save();word(ix,s,t);ix.fillStyle='#fff';ix.fillText(s.word,0,0);ix.restore();ix.globalCompositeOperation='source-in';ix.drawImage(glc,0,0,w,h);
      // The letters arrive in slices, then lock together
      const j=1-clamp(t/.16);if(j>0){const n=9;for(let i=0;i<n;i++){const y=Math.floor(i*h/n),z=Math.ceil(h/n);x.drawImage(ink,0,y,w,z,(i%2?1:-1)*j*w*.07*((i*7%5)/4+.3),y,w,z)}}else x.drawImage(ink,0,0)}
    x.restore();const e=t/.34;if(e<1){x.save();x.globalAlpha=1-e*e;path(x,s.i%6,out(e));x.strokeStyle=s.c;x.lineWidth=5*D;x.stroke();x.restore()}};
  // While the pictures get ready: the sound bars of the site fill up
  const opening=(t,p)=>{x.fillStyle='#08050b';x.fillRect(0,0,w,h);const n=41,s=Math.min(w*.8,720*D)/n,a=out(t/.7);for(let i=0;i<n;i++){const d=Math.abs(i-20)/20,v=(1-d*d)*(.35+.65*Math.abs(Math.sin(t*7+i*.9)*Math.cos(t*3.1-i*.37)));x.fillStyle=i/n<p?RED:'#4a1a24';const b=Math.max(3*D,a*v*h*.2);x.fillRect(w/2+(i-n/2)*s+s*.2,h/2-b,s*.6,b*2)}};
  // The end: the logo lands where it lives on the page, and the picture is cut open around it
  const ending=(t,T)=>{const r=document.querySelector('#logo img').getBoundingClientRect(),there=r.width>0&&r.bottom>60&&r.top<innerHeight,R=there?{x:(r.left+r.width/2)*D,y:(r.top+r.height/2)*D,s:r.width*D}:{x:w/2,y:h/2,s:Math.min(w,h)*.8};
    const slam=clamp(t/.34),k=1+2.6*Math.pow(1-slam,3),hit=t-.34,open=clamp((t-.75)/.62),e=open*open*(3-2*open),sh=hit>0?Math.exp(-hit*9)*14*D*Math.sin(hit*70):0,l=h*.3;
    box.classList.add('on');x.clearRect(0,0,w,h);if(open<1){paint('High motion',T*1.6,.4);for(const d of [-1,1]){x.save();x.translate(d*e*(w*.5+l*1.2),0);x.beginPath();x.moveTo(R.x+l,-2);x.lineTo(R.x-l,h+2);x.lineTo(d<0?-l*2:w+l*2,h+2);x.lineTo(d<0?-l*2:w+l*2,-2);x.closePath();x.save();x.clip();x.drawImage(glc,0,0,w,h);x.fillStyle='#08050b66';x.fillRect(0,0,w,h);x.restore();if(open>0){x.strokeStyle='#ff8f99';x.lineWidth=6*D;x.beginPath();x.moveTo(R.x+l,0);x.lineTo(R.x-l,h);x.stroke()}x.restore()}}
    if(hit>0&&hit<.6)for(let i=0;i<3;i++){const g=clamp(hit/.6-i*.12);if(g>0){x.globalAlpha=1-g;x.strokeStyle=[RED,'#ff8f99',PURPLE][i];x.lineWidth=(16*(1-g)+2)*D;x.beginPath();x.arc(R.x,R.y,R.s*.42+out(g)*w*.6,0,6.3);x.stroke()}}
    x.globalAlpha=clamp(t/.12);if(logo)x.drawImage(logo,R.x-R.s*k/2+sh,R.y-R.s*k/2+sh*.5,R.s*k,R.s*k);x.globalAlpha=1};

  const t0=performance.now();let was=0,T=0,phase=0,at=0,cur=null,late=0,raf=0,made=0;
  const next=()=>shots.find(s=>!s.done&&ready(s.fx));
  const frame=ms=>{if(!live)return;raf=requestAnimationFrame(frame);const dt=was?Math.min(.1,(ms-was)/1000):.016;was=ms;T+=dt;at+=dt;
    // Every picture is prepared beside the page. Browsers that can't do that prepare one per frame
    for(let i=par?23:1;i&&made<SHOTS.length;i--)make(SHOTS[made++][0]);
    if(phase===0){const n=shots.filter(s=>ready(s.fx)).length;opening(T,n/12);if(T>.9&&letters&&n>=12||T>3.2){const s=next();if(!s)return finish();phase=1;at=0;cur=s;s.done=true;shown.push(s.fx);px.drawImage(cv,0,0)}else return}
    if(phase===1&&at>=BEAT){const s=next(),left=shots.some(s=>!s.done&&!progs[s.fx]?.bad);
      if(s){px.clearRect(0,0,w,h);px.drawImage(cv,0,0);cur=s;s.done=true;shown.push(s.fx);at=Math.min(at-BEAT,.05);late=0}else if(!left||(late+=dt)>.8){phase=2;at=0}}
    if(phase===1){x.setTransform(1,0,0,1,0,0);if(at<.36)x.drawImage(prev,0,0);shot(cur,at,T)}
    else{ending(at,T);if(at>1.42)finish()}};
  const resize=()=>size();addEventListener('resize',resize);
  stopNow=()=>{live=false;cancelAnimationFrame(raf);removeEventListener('resize',resize);window.o1film={seconds:+T.toFixed(1),shown};x.clearRect(0,0,w,h);gl.getExtension('WEBGL_lose_context')?.loseContext()};
  raf=requestAnimationFrame(frame);
};
again.onclick=()=>{scrollTo({top:0,behavior:'instant'});play()};
if(box.open){window.o1introGo=true;scrollY>40?finish():play()}
}
