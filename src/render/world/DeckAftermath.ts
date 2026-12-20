/** Room-space details baked into the deck paint at preparation. All strokes
 * share the deck's hull and collision clip, and follow a fixed sequence. */
type Pen = CanvasRenderingContext2D;

function stream(seed:number){
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

function frost(c:Pen,x:number,y:number,direction:number){
  const next=stream(x+13*y);
  c.save();
  c.translate(x,y);
  c.rotate(direction);
  const frost=c.createRadialGradient(0,0,4,0,0,72);
  frost.addColorStop(0,'#a5efff');
  frost.addColorStop(1,'#a5efff00');
  c.globalAlpha=.46;
  c.fillStyle=frost;
  c.fillRect(-72,-72,144,144);
  // Ice lacing runs away from the gasket, with shorter branches at the tips.
  for(let i=0;i<13;i++){
    c.rotate(.23);
    c.save();
    const length=19+next()*48;
    c.translate(0,next()*7);
    c.globalAlpha=.12+next()*.22;
    c.beginPath();c.moveTo(0,0);c.lineTo(1,-length);
    for(let d=11;d<length-5;d+=6){
      const size=(length-d)*.27;
      c.moveTo(-size,-d-size);c.lineTo(0,-d);c.lineTo(size,-d-size);
    }
    c.strokeStyle='#cdffff';c.lineWidth=1.5;c.stroke();c.restore();
  }
  c.restore();
}

function rubber(c:Pen){
  // Twin sets of tread imprints curve into the loader's tipping point.
  const curve=new Path2D('M110 276C433 276 264 748 704 748Q970 748 1022 578');
  for(const side of [-1,1]){
    c.save();c.translate(0,side*33);
    c.strokeStyle='#212631';
    c.lineWidth=16;c.globalAlpha=.22;c.stroke(curve);
    c.lineWidth=13;c.globalAlpha=.29;c.setLineDash([3,5]);c.stroke(curve);
    c.restore();
  }
}

function baggage(c:Pen){
  // Torn tickets and splayed manifests drift away from the tipped trolley.
  const next=stream(117);
  for(const [x,y,a] of [[379,651,.4],[405,672,.76],[420,652,1.9],
      [453,606,-.2],[774,419,-.45],[757,438,.41],[734,402,-.2],
      [1198,401,.32],[1219,409,-.57],[1234,425,.22],[1146,591,-.8]]){
    c.save();c.translate(x,y);c.rotate(a);
    c.globalAlpha=.6;c.fillStyle='#313030';c.fillRect(-8,-5,20,14);
    c.fillStyle='#e2d4b8';c.fillRect(-9,-7,19,14);
    c.fillStyle='#885135';c.fillRect(-9,-7,4,14);
    for(let i=0;i<3;i++){
      c.fillStyle='#514848';c.fillRect(-3,i*3-5,6+next()*6,1.5);
    }
    c.restore();
  }
}

export function paintDeckAftermath(c:Pen,id:string){
  c.save();c.setLineDash([]);
  switch(id){
  }
  c.restore();
}
