// Hồi Viêm only. Follow the posed fighter, not a sphere around the root.
// These routines run inside the shared one-draw wake program.
export const HAKI_EMBERS_VERTEX = /* glsl */ `
uniform vec3 uEmberHips;
uniform vec4 uEmberFeet, uEmberShoulders; // local centre + half the joint span
uniform float uEmberFull;

float ignition(float t) {
  return smoothstep(.28,.46,t)*(1.-smoothstep(.54,.72,t));
}

vec3 emberOnBody(float h, vec2 n, float free) {
  float floorY = max(-.025,uEmberFeet.y-.055);
  float H = max(1.2,max(uHead.y+.28,uEmberShoulders.y+.49)-floorY);
  float hip = clamp((uEmberHips.y-floorY)/H,.28,.64);
  float shoulder = clamp((uEmberShoulders.y-floorY)/H,hip+.1,.88);
  vec2 ax = mix(uEmberFeet.xz,uEmberHips.xz,smoothstep(0.,hip,h));
  ax = mix(ax,uEmberShoulders.xz,smoothstep(hip-.07,shoulder,h));
  ax = mix(ax,uHead.xz,smoothstep(shoulder+.08,1.12,h));
  float leg = max(uFit.x*.37,.21+uEmberFeet.w*.77);
  float side = uEmberShoulders.w + .38*uFit.x;
  float R = mix(leg, side*.84, smoothstep(.06,hip,h));
  R = mix(R,side,smoothstep(hip,shoulder,h));
  R = mix(R,side*.64,smoothstep(shoulder+.04,1.13,h));
  vec2 r = vec2(R,R*.82) + free;
  vec2 p = ax + n*r + uDrift*(.36*smoothstep(.55,1.20,h));
  return vec3(p.x,floorY+H*h,p.y);
}

void drawEmbers() {
  float s = aPacket.x, offset = aPacket.y, lane = aPacket.z, kind = aPacket.w;
  float x = position.x, y = uv.y;
  bool stream = kind < .5, release = kind > 3.5;
  bool crest = (kind > .5 && kind < 1.5) || release;
  bool spark = kind > 1.5 && kind < 2.5, intake = kind > 2.5 && kind < 3.5;
  if (release && uKick <= .06) {
    vLook = vec4(0.);
    vDrive = 0.;
    gl_Position = vec4(2.,2.,2.,1.);
    return;
  }
  float beat = fract(uFlowClock*.64+.12);
  float surge = max(ignition(beat),.89*ignition(fract(beat+.50)));
  float push = max(uEmberFull*surge,uKick*.92);
  float head = fract(uFlowClock*(stream ? .82 : .64)+offset);
  // uKick is the existing decaying 100% Haki edge. Read its age without
  // restarting the ongoing streams or waiting for their next beat.
  if (release) head = offset - .25*log(max(.06,uKick));
  float t = head-(1.-y)*(stream ? .60+.093*s : .51);
  float life, h, reach, q = lane, width = 0., fire = push;
  if (intake) {
    // Two open runs up the shins; the rim contracts into the next front.
    float squeeze = smoothstep(.025,.29,head), brim = sin(y*3.14159);
    q += (1.-y)*2.23 - squeeze*.44;
    h = .055 + .15*squeeze + .095*x*brim + .059*y;
    reach = mix(.22,.054,squeeze) + .085*x*brim;
    life = smoothstep(.012,.10,head)*(1.-smoothstep(.29,.46,head))*(.50+.46*uEmberFull);
    fire = .43*squeeze;
    t = head;
  } else if (spark) {
    float at = .36+.19*s, flight = (head-at)/(.27+.14*s), k = clamp(flight,0.,1.);
    q += .37*s + .27*k;
    h = .41+.29*s+.66*k-.23*k*k;
    reach = .062 + .20*k;
    life = smoothstep(0.,.16,flight)*(1.-smoothstep(.56,1.,flight))*(.47+.51*uEmberFull);
    if (uFlowLight > .5 && s < .48) life = 0.;
    t = head;
  } else if (crest) {
    float k = smoothstep(.19,.67,t), plume = ignition(t);
    // Short folded release off the shoulder. It rises much farther than it
    // travels sideways, and leaves the wrap visibly connected at the hip.
    q += .48*k + .13*sin(10.6*t+s*7.);
    float full = release ? 1. : uEmberFull;
    h = .25 + (.68+.28*full)*k + .10*uKick*k;
    reach = .019 + .225*k + .065*plume;
    width = uFit.x*(.42+.20*plume)*(.59+.41*full);
    fire = release ? .64+.36*plume : max(plume*full, push*.32);
    life = smoothstep(.11,.32,t)*(1.-smoothstep(.64,.85,t));
    life *= release ? .94*smoothstep(.06,.17,uKick) : .22+.78*full;
  } else {
    // Rows sample earlier points along the stream, not just opacity on a
    // fixed ribbon. Several staggered starts keep the body clad between beats.
    float k = clamp(t,0.,1.);
    float turn = s < .45 ? .95 : -.93;
    q += turn*(.91*k+.26*k*k) + .19*sin(11.8*t+s*9.);
    h = .028 + .14*s + k*(1.04-.14*s+.17*push);
    reach = .047 + k*(.081+.106*push) + .036*sin(t*17.+s*8.);
    width = uFit.x*(.37+.095*s+.13*push);
    fire = push*(.64+.17*smoothstep(.45,.84,h));
    life = smoothstep(.005,.085,t)*(1.-smoothstep(.79,.96,t));
    life *= 1.-smoothstep(.92,1.,head);
  }
  vec2 n = radial(q);
  vec3 p = emberOnBody(h,n,reach);
  if (stream || crest) {
    float taper = .17 + .83*smoothstep(.01,.31,y)*(1.-.91*smoothstep(.71,1.,y));
    float lip = max(0.,x);
    // Fold the sheet outward so a flank still has body when viewed edge-on.
    float flare = smoothstep(.36,.90,h);
    float roll = x*(.76+.44*flare) + .51*lip*lip;
    p.xz += width*taper*(vec2(-n.y,n.x)*x*.72 + n*roll);
    p.y += width*taper*(.15*x+(.41+.28*flare)*lip*lip);
  }
  vec3 world = (modelMatrix*vec4(p,1.)).xyz;
  vec3 normalOut = normalize(mat3(modelMatrix)*vec3(n.x,0.,n.y));
  float front = smoothstep(.32,.98,dot(normalOut,normalize(cameraPosition-world)));
  // The hot zones ride the flanks. No white veil over the face/hands.
  life *= 1.-front*mix(.58,.93,smoothstep(.43,.86,h));
  vec4 view = modelViewMatrix*vec4(p,1.);
  if (spark) {
    float size = mix(.015,.044,s)*length(modelMatrix[0].xyz)*uFit.x;
    view.xy += size*vec2(x+.26*position.y,position.y*(1.45+1.26*s));
  }
  vLook = vec4(life,s,t,kind);
  vDrive = fire;
  gl_Position = projectionMatrix*view;
}
`;

export const HAKI_EMBERS_FRAGMENT = /* glsl */ `
uniform float uEmberFull;
vec4 shadeEmbers(float a, float s, float age, float kind, float x, float y) {
  if (kind > 2.5 && kind < 3.5) {
    float n = vnoise(vec2(y*16. - age*29., x*3.8+s));
    float edge = 1.-smoothstep(.30,.96,abs(x+.13*sin(y*28.))+.34*n);
    a *= edge*smoothstep(.01,.17,y)*(1.-smoothstep(.68,1.,y));
    return vec4(mix(uColor*.92,uCrest*2.20,n*vDrive+.29)*a,a*.54);
  }
  if (kind > 1.5 && kind < 2.5) {
    float shape = 1.-smoothstep(.51,1.,abs(x)+abs(y*2.-1.)*.79);
    a *= shape;
    vec3 c = mix(uCrest,vec3(1.), .36+.30*vDrive);
    return vec4(c*(1.65+2.02*vDrive)*a,a*.44);
  }
  // A wide saturated body, hot inner folds and a smaller near-white ridge.
  // Raise emissive energy on those folds, not the scene exposure or bloom.
  float n = vnoise(vec2(x*2.9+s*16., y*7.4-age*14.));
  float fold = x + .16*sin(y*13.4+age*9.2+s*8.) + .34*(n-.46);
  float fork = smoothstep(.30,.69,y)*(1.-smoothstep(.79,.96,y));
  float tear = .32*fork*smoothstep(.64,.95,.5+.5*cos(x*13. + y*9. + n*8.));
  float cuts = abs(fold)+.22*n+tear;
  float shape = 1.-smoothstep(.68,1.,cuts);
  float body = (1.-smoothstep(.19,.68,cuts))*(.78+.22*n);
  float ridge = (1.-smoothstep(.09,.46,cuts))*smoothstep(.17,.38,y)*(1.-smoothstep(.83,.98,y));
  float heat = clamp(vDrive,0.,1.);
  vec3 redEdge = mix(uColor*.94,uColor*vec3(1.12,.36,.12),uHeat*.73);
  vec3 outer = mix(redEdge,mix(uColor,uCrest,.22)*(1.57+.74*heat),body);
  vec3 whiteHot = mix(uCrest,vec3(1.),.19+.53*heat);
  vec3 hue = outer + whiteHot*ridge*(.25 + .55*uEmberFull + 3.75*heat);
  a *= shape * smoothstep(.016,.15,y)*(1.-smoothstep(.87,1.,y)) * (.68+.38*body);
  return vec4(hue*a, min(.78,a*.72));
}
`;
