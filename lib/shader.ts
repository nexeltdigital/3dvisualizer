export const vertexShader = `
varying vec2 photoUV;
void main(){
 photoUV=vec2(uv.x,1.-uv.y);
 gl_Position=vec4(position.xy,0.,1.);
}`;

export const fragmentShader = `
varying vec2 photoUV;
uniform sampler2D photo,clipMap,albedo,variant,shadowMap,illuminationMap;
uniform mat3 projection;
uniform vec2 dims,tile,offset,anchor;
uniform float angle,grout,light;
uniform bool varyTiles,useShadow,useLighting;
uniform int pattern, mapping;
uniform vec3 joint;
float hash(vec2 cell){
 vec3 v=fract(vec3(cell.xyx)*.1031);
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 vec2 st=photoUV;
 float coverage=texture2D(clipMap,st).r;
 if(coverage<0.002)discard; vec3 plane=projection*vec3(st,1.);
 vec2 world=(plane.xy/plane.z-anchor)*dims;
 // For panoramas, intersect the spherical ray with a horizontal or vertical plane.
 if(mapping>0){
   float longitude=(st.x-.5)*6.28318531;
   float elevation=(.5-st.y)*3.14159265;
   vec3 ray=vec3(sin(longitude)*cos(elevation),sin(elevation),cos(longitude)*cos(elevation));
   if(mapping==3){
     vec2 projected=turn(dims.y*.01745329252)*ray.xz;
     if(projected.y<.015)discard;
     world=vec2(projected.x,-ray.y)*dims.x/projected.y;
   }else{
     float denom=mapping==1?-ray.y:ray.y;
     if(denom<.015)discard;
     world=ray.xz*dims.x/denom;
   }
 }
 vec2 mm=turn(angle)*world+offset;
 vec2 size=tile;
 if(pattern==3)mm=turn(1.57079633)*mm;
 if(pattern==4||pattern==5)mm=turn(.78539816)*mm;
 vec2 cell,uv;
 vec2 footprint=fwidth(mm);
 if(pattern==5){
   // Alternating diagonal runs of horizontal and vertical planks.
   float n=max(2.,floor(max(size.x,size.y)/min(size.x,size.y)+.5));
   float unit=min(size.x,size.y);
   vec2 g=mm/unit;
   vec2 c=floor(g);
   float p=mod(c.x-c.y,2.*n);
   if(p<n){cell=c-vec2(p,0.);uv=vec2((p+fract(g.x))/n,fract(g.y));}
   else {float v=2.*n-1.-p;cell=c-vec2(0.,v);uv=vec2((v+fract(g.y))/n,fract(g.x));footprint=footprint.yx;}
   size=vec2(n*unit,unit);
   if(tile.y>tile.x){uv=uv.yx;size=size.yx;footprint=footprint.yx;}
 }else{
   if(pattern==6){
     float w=max(size.x,size.y)*.70710678;
     float strip=floor(mm.x/w);
     float dir=mod(strip,2.)*2.-1.;
     mm.y+=dir*mm.x;
     footprint.y+=footprint.x;
     size=vec2(w,min(size.x,size.y)*1.41421356);
   }
   vec2 g=mm/size;
   float row=floor(g.y);
   if(pattern==1)g.x+=.5*row;
   if(pattern==2)g.x+=row/3.;
   if(pattern==7)g.x+=hash(vec2(row,13.));
   cell=floor(g);uv=fract(g);
 }
 float seed=varyTiles?hash(cell+vec2(17.,9.)):0.;
 vec2 at=uv;
 if(seed>.5)at.x=1.-at.x;
 if(fract(seed*2.)>.5)at.y=1.-at.y;
 if(pattern==6 && tile.y>tile.x)at=at.yx;
 vec2 lod=max(vec2(.0001),footprint/size);
 vec3 a=textureGrad(albedo,at,vec2(lod.x,0.),vec2(0.,lod.y)).rgb;
 vec3 b=textureGrad(variant,at,vec2(lod.x,0.),vec2(0.,lod.y)).rgb;
 vec3 tex=mix(a,b,step(.64,seed))*(varyTiles?.958+.084*seed:1.);
 if(pattern==8&&mod(cell.x+cell.y,2.)>.5)tex*=.44;
 vec2 edge=min(uv,1.-uv)*size;
 vec2 aa=max(footprint,vec2(.15));
 vec2 line=clamp((grout*.5-edge)/aa+.5,0.,1.)*min(vec2(1.),grout/aa);
 float seam=max(line.x,line.y);
 vec3 base=texture2D(photo,st).rgb;
 float y=dot(base,vec3(.299,.587,.114));
 float illumination=useShadow?texture2D(shadowMap,st).r/max(.08,light):y/max(.08,light);
 if(useLighting)illumination*=texture2D(illuminationMap,st).r*2.;
 vec3 tint=mix(vec3(1.),base/max(.06,y),.32);
 vec3 result=mix(tex,joint,seam)*illumination*tint;
 result+=smoothstep(1.,1.47,illumination)*.19;
 gl_FragColor=vec4(result,coverage);
}`;
