import * as THREE from 'three';

const quadVert=/* glsl */`
varying vec2 vUV;
void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

/** Six-pinwheel negative iris on the real eye socket, plus a narrowly focussed red flare.
 * This is behind the near hair strands when the shot isn't looking at the face. */
export function mangekyo() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    vertexShader:quadVert, fragmentShader:/* glsl */`
    uniform float uAlpha,uT;
    varying vec2 vUV;
    void main(){
      vec2 p=(vUV-.5)*2.;
      float r=length(p),a=atan(p.y,p.x)+.44*uT;
      float petal=cos(a*6.-r*8.2);
      float aa=max(fwidth(r)*.55,.008);
      float disk=1.-smoothstep(.29-aa,.30+aa,r);
      float pupil=max(1.-smoothstep(.050,.083,r),smoothstep(.22,.62,petal)*smoothstep(.02,.075,r)*(1.-smoothstep(.22,.255,r)));
      float limbal=smoothstep(.243,.287,r);
      float red=(1.-pupil*.94)*(.8-.63*limbal);
      float gleam=1.-smoothstep(.012,.042,length(p-vec2(-.09,.105)));
      float spike=exp(-abs(p.y+p.x*.065)*75.-abs(p.x)*3.7)*(1.-smoothstep(.60,.97,abs(p.x)));
      float fade=exp(-r*r*27.)*(1.-disk);
      vec3 iris=mix(vec3(.018,.001,.004),vec3(1.2,.031,.060),red) + vec3(1.,.60,.60)*gleam;
      vec3 flare=vec3(.87,.019,.066)*(fade*.69+spike*.59);
      float alpha=max(disk,clamp(spike*.70+fade*.46,0.,1.));
      if(alpha<.009) discard;
      gl_FragColor=vec4(mix(flare,iris,disk),alpha*uAlpha);
    }`,
    uniforms:{uAlpha:{value:0},uT:{value:0}},transparent:true,depthWrite:false,fog:false,
  }));
  m.name='kirin-mangekyo';m.renderOrder=19;
  return m;
}

export function corona() {
  const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    vertexShader:quadVert, fragmentShader:/* glsl */`
    uniform float uAlpha,uHot;
    varying vec2 vUV;
    void main(){
      vec2 p=(vUV-0.5)*2.; float r=length(p);
      float fade=(1.-smoothstep(.3,1.,r));
      float aura=exp(-r*r*8.2)*fade;
      float core=(1.-smoothstep(.035,.22,r));
      vec3 c=vec3(.11,.39,1.)*aura*(.32+.34*uHot)+vec3(.87,.96,1.)*core*(.58+.69*uHot);
      gl_FragColor=vec4(c*uAlpha,1.);
    }`,
    uniforms:{uAlpha:{value:0},uHot:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending, fog:false,
  }));
  m.name='kirin-local-corona';m.renderOrder=15;
  return m;
}

export function pressureWave() {
  const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    vertexShader:quadVert, fragmentShader:/* glsl */`
    uniform float uT,uAlpha;
    varying vec2 vUV;
    void main(){
      vec2 p=2.*vUV-1.;
      float a=atan(p.y,p.x),r=length(p);
      float k=1.-pow(1.-uT,2.65);
      float rim=.065+.85*k, d=r+sin(a*13.+uT*8.)*.008+sin(a*31.-uT*21.)*.005;
      float tear=.57+.43*smoothstep(-.6,.6,sin(a*26.+3.7*sin(a*7.)-uT*9.));
      float line=(1.-smoothstep(.005,.026,abs(d-rim)))*tear;
      float corona=exp(-abs(d-rim)*31.);
      float mixOut=(1.-smoothstep(.83,1.,r)) * uAlpha;
      float inner=smoothstep(.0,.037,rim-d)*(1.-smoothstep(.025,.12,rim-d));
      vec3 c=vec3(.37,.68,1.)*line*.79 + vec3(.07,.19,.50)*(corona*.42+inner*.54)*tear;
      gl_FragColor=vec4(c*mixOut,1.);
    }`,
    uniforms:{uT:{value:0},uAlpha:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,forceSinglePass:true,
  }));
  m.name='kirin-surface-pressure';m.rotation.x=-Math.PI/2;m.scale.setScalar(15.1);m.renderOrder=14;
  return m;
}
