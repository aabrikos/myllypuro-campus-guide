const paths=Object.fromEntries(destinations.map(place=>[place.key,place.route]));
function bearing(dx,dz){return Math.atan2(dx,-dz)}
function newWalk(key){return {route:paths[key],next:0}}
function guidance(walk,x,z,yaw){
  while(walk.next<walk.route.length){
    const [tx,tz]=walk.route[walk.next];
    const radius=walk.next===walk.route.length-1?1.5:1.0;
    if(Math.hypot(tx-x,tz-z)>radius){
      const offset=bearing(tx-x,tz-z)-yaw;
      return {angle:Math.atan2(Math.sin(offset),Math.cos(offset)),arrived:false};
    }
    walk.next++;
  }
  return {angle:0,arrived:true};
}
// The starting orientation is forward along the main corridor (negative Z).
function routeLegs(route) {
  let previous = [0, 0];
  let heading = 0;
  const legs = [];
  for (const point of route) {
    const dx = point[0] - previous[0];
    const dz = point[1] - previous[1];
    const distance = Math.hypot(dx, dz);
    if (!distance) continue;
    const nextHeading = bearing(dx, dz);
    const delta = nextHeading - heading;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    const degrees = Math.abs(turn * 180 / Math.PI);
    let instruction = 'Continue ahead';
    if (degrees > 150) instruction = 'Turn back';
    else if (degrees >= 25) {
      const verb = degrees < 60 ? 'Bear' : 'Turn';
      instruction = verb + (turn > 0 ? ' right' : ' left');
    }
    if (legs.length && instruction === 'Continue ahead') legs.at(-1).distance += distance;
    else legs.push({ instruction, distance });
    previous = point;
    heading = nextHeading;
  }
  return legs;
}
if(typeof module!=='undefined')module.exports={newWalk,guidance,bearing};



