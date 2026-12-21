/** Two crossing fuel runs. Coordinates are fractions of the native burn radius.
 * Both the long-lived ability field and small cinder sites use this profile. */
export const fuelSpillShader = `
float fuelProfile(vec2 p,vec2 axis,float skew){
 vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
 q.y+=q.x*(.16*q.x-.09);
 float mainRun=length((q-vec2(.055,0.))*vec2(1.,1.43+.23*skew))-.91;
 q.x+=q.y*(.39*skew+.22);
 float branch=length((q-vec2(-.14*skew,.09))*vec2(1.85-.24*skew,1.))-.82;
 return min(mainRun,branch);
}
float fuelSpill(vec2 p,float heading){
 return fuelProfile(p,vec2(cos(heading),sin(heading)),sin(heading*3.7));
}`;
