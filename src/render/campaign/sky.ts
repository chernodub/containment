// Shared by the orbital views and the sunset on Orchard Row.
export const screenVertex=`
  varying vec2 at;
  void main(){
    gl_Position=vec4(position.xy,.9999,1.);
    at=position.xy;
  }
`;
export const grain=`
  float hash(vec2 p){
    vec3 n=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    n+=dot(n,n.yzx+19.19);
    return fract((n.x+n.y)*n.z);
  }
  float ink(vec2 p){
    vec2 i=floor(p),j=fract(p);
    vec2 f=j*j*(3.-2.*j);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
  }
  float stratus(vec2 p){
    mat2 shift=mat2(1.74,1.083,-1.083,1.74);
    float v=.56*ink(p);
    p=shift*p+vec2(1.63,.66);v+=.258*ink(p);
    p=shift*p+vec2(1.33,.266);v+=.124*ink(p);
    p=shift*p+vec2(1.11,4.81);v+=.062*ink(p);
    return v;
  }
`;
