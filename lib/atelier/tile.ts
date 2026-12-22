import * as T from "three";
import type { Coat } from "./model";
import type { Product } from "../types";
export const layouts = [
  "Straight",
  "Brick 50%",
  "Brick 33%",
  "Brick 25%",
  "Diagonal",
  "Herringbone",
  "Double herringbone",
  "Chevron",
  "Checkerboard",
  "Basketweave",
  "Random",
];
// Physical UVs are generated in metres. Preserve Three's lighting and reflections.
export function pattern(
  material: T.MeshPhysicalMaterial,
  c: Coat,
  p: Product,
  alt: T.Texture,
) {
  const layout = layouts.indexOf(c.pattern || "Straight"),
    width = p.width * (c.scale || 1),
    height = p.height * (c.scale || 1);
  material.customProgramCacheKey = () => "forma-tile-1";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      sheet: { value: new T.Vector2(width, height) },
      jointColor: { value: new T.Color(c.line || "#adaba6") },
      jointMM: { value: c.grout ?? 3 },
      layoutId: { value: layout },
      otherFace: { value: alt },
    });
    shader.fragmentShader =
      "uniform vec2 sheet; uniform vec3 jointColor; uniform float jointMM; uniform int layoutId; uniform sampler2D otherFace;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
 vec2 pos3=vMapUv*sheet;
 vec2 size3=sheet;
 if(layoutId==4||layoutId==5||layoutId==6)pos3=mat2(.707107,.707107,-.707107,.707107)*pos3;
 vec2 edge3=fwidth(pos3);
 vec2 at3,cell3;
 if(layoutId==5||layoutId==6){
 float unit3=min(sheet.x,sheet.y),n3=max(2.,floor(max(sheet.x,sheet.y)/unit3+.5));
 float lanes=layoutId==6?2.:1.;
 vec2 g=pos3/vec2(unit3*lanes);
 vec2 a=floor(g);
 float span=max(1.,floor(n3/lanes+.5)),step3=mod(a.x-a.y,span*2.);
 if(step3<span){cell3=a-vec2(step3,0.);at3=vec2((step3+fract(g.x))/span,fract(g.y*lanes));}
 else{float v=2.*span-1.-step3;cell3=a-vec2(0.,v);at3=vec2((v+fract(g.y))/span,fract(g.x*lanes));edge3=edge3.yx;}
 size3=vec2(span*unit3*lanes,unit3);
 if(sheet.y>sheet.x){at3=at3.yx;edge3=edge3.yx;size3=size3.yx;}
 }else{
 if(layoutId==7){
 float w=max(sheet.x,sheet.y)*.707107;
 pos3.y+=(mod(floor(pos3.x/w),2.)*2.-1.)*pos3.x;
 size3=vec2(w,min(sheet.x,sheet.y)*1.41421);
 }else if(layoutId==9){
 float size=max(sheet.x,sheet.y);
 if(mod(dot(floor(pos3/size),vec2(1.)),2.)>.5)pos3=pos3.yx;
 size3=vec2(size,size/max(2.,floor(size/min(sheet.x,sheet.y)+.5)));
 }
 vec2 g=pos3/size3;float row3=floor(g.y);
 if(layoutId==1)g.x+=row3*.5;
 if(layoutId==2)g.x+=row3/3.;
 if(layoutId==3)g.x+=row3*.25;
 if(layoutId==10)g.x+=fract(sin(row3*23.32)*347.45);
 cell3=floor(g);at3=fract(g);
 }
 float seed3=fract(sin(dot(cell3,vec2(13.124,5.365)))*8753.1);
 vec2 faceUV=seed3>.5?1.-at3:at3;
 vec2 pix=max(vec2(.0001),edge3/size3);
 vec4 primary3=textureGrad(map,faceUV,vec2(pix.x,0.),vec2(0.,pix.y));
 vec4 secondary3=textureGrad(otherFace,faceUV,vec2(pix.x,0.),vec2(0.,pix.y));
 vec3 base3=mix(primary3.rgb,secondary3.rgb,step(.6,seed3))*(.969+.062*seed3);
 if(layoutId==8&&mod(cell3.x+cell3.y,2.)>.5)base3*=.45;
 vec2 dist3=min(at3,1.-at3)*size3;
 vec2 filt=max(edge3,vec2(.1));
 vec2 joint3=clamp((jointMM*.5-dist3)/filt+.5,0.,1.)*min(vec2(1.),jointMM/filt);
 diffuseColor.rgb*=mix(base3,jointColor,max(joint3.x,joint3.y));
 `,
      );
  };
}
