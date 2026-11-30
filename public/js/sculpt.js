// sculpt.js: digital clay. Shapes are signed distance functions blended with smooth unions; a surface-nets
// mesher turns them into smooth meshes with normals from the field gradient and colours painted per vertex.

/* ---------- distance primitives (all scalar, no allocation) ---------- */
const SD={
  sph:(x,y,z,cx,cy,cz,r)=>Math.sqrt((x-cx)*(x-cx)+(y-cy)*(y-cy)+(z-cz)*(z-cz))-r,
  ell:(x,y,z,cx,cy,cz,rx,ry,rz)=>{const px=(x-cx)/rx,py=(y-cy)/ry,pz=(z-cz)/rz,k0=Math.sqrt(px*px+py*py+pz*pz),k1=Math.sqrt(px*px/(rx*rx)+py*py/(ry*ry)+pz*pz/(rz*rz));return k0*(k0-1)/(k1||1e-6)},
  // tapered capsule (round cone) from a to b with radii ra, rb
  cap:(x,y,z,ax,ay,az,bx,by,bz,ra,rb)=>{const px=x-ax,py=y-ay,pz=z-az,ux=bx-ax,uy=by-ay,uz=bz-az,l2=ux*ux+uy*uy+uz*uz;
    let h=(px*ux+py*uy+pz*uz)/l2;h=h<0?0:h>1?1:h;const dx=px-ux*h,dy=py-uy*h,dz=pz-uz*h;return Math.sqrt(dx*dx+dy*dy+dz*dz)-(ra+(rb-ra)*h)},
  // torus lying in the xz plane
  tor:(x,y,z,cx,cy,cz,R,r)=>{const q=Math.sqrt((x-cx)*(x-cx)+(z-cz)*(z-cz))-R;return Math.sqrt(q*q+(y-cy)*(y-cy))-r},
  smin:(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25},
  smax:(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.max(a,b)+h*h*k*.25}
};
function hash3(x,y,z){const h=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return h-Math.floor(h)}
function vnoise(x,y,z){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=x-ix,fy=y-iy,fz=z-iz,
  ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy),uz=fz*fz*(3-2*fz),L=(a,b,t)=>a+(b-a)*t;
  return L(L(L(hash3(ix,iy,iz),hash3(ix+1,iy,iz),ux),L(hash3(ix,iy+1,iz),hash3(ix+1,iy+1,iz),ux),uy),
           L(L(hash3(ix,iy,iz+1),hash3(ix+1,iy,iz+1),ux),L(hash3(ix,iy+1,iz+1),hash3(ix+1,iy+1,iz+1),ux),uy),uz)}
const hex=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};
const mixc=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const sstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};

/* ---------- surface nets ---------- */
// f(x,y,z) -> signed distance (negative inside); col(x,y,z) -> [r,g,b] in sRGB 0..1; b = [x0,y0,z0,x1,y1,z1]
function sculpt(f,col,b,cell){
  const[x0,y0,z0,x1,y1,z1]=b,nx=Math.ceil((x1-x0)/cell)+1,ny=Math.ceil((y1-y0)/cell)+1,nz=Math.ceil((z1-z0)/cell)+1,sy=nx,sz=nx*ny;
  const v=new Float32Array(nx*ny*nz);let o=0;
  for(let k=0;k<nz;k++){const z=z0+k*cell;for(let j=0;j<ny;j++){const y=y0+j*cell;for(let i=0;i<nx;i++)v[o++]=f(x0+i*cell,y,z)}}
  const vid=new Int32Array(nx*ny*nz).fill(-1),P=[];
  const CO=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],ED=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  const cv=new Float32Array(8);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const g=i+sy*j+sz*k;let m=0;
    for(let c=0;c<8;c++){const q=CO[c];cv[c]=v[g+q[0]+q[1]*sy+q[2]*sz];if(cv[c]<0)m|=1<<c}
    if(m===0||m===255)continue;
    let ax=0,ay=0,az=0,n=0;
    for(const[a,bb]of ED){const va=cv[a],vb=cv[bb];if((va<0)===(vb<0))continue;const t=va/(va-vb),A=CO[a],B=CO[bb];
      ax+=A[0]+(B[0]-A[0])*t;ay+=A[1]+(B[1]-A[1])*t;az+=A[2]+(B[2]-A[2])*t;n++}
    vid[g]=P.length/3;P.push(x0+(i+ax/n)*cell,y0+(j+ay/n)*cell,z0+(k+az/n)*cell);
  }
  const I=[];
  const quad=(a,b2,c,d,flip)=>{if(a<0||b2<0||c<0||d<0)return;if(flip)I.push(a,c,b2,a,d,c);else I.push(a,b2,c,a,c,d)};
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const g=i+sy*j+sz*k,in0=v[g]<0;
    if(j>0&&k>0&&(v[g+1]<0)!==in0)quad(vid[g],vid[g-sy],vid[g-sy-sz],vid[g-sz],in0);
    if(i>0&&k>0&&(v[g+sy]<0)!==in0)quad(vid[g],vid[g-sz],vid[g-1-sz],vid[g-1],in0);
    if(i>0&&j>0&&(v[g+sz]<0)!==in0)quad(vid[g],vid[g-1],vid[g-1-sy],vid[g-sy],in0);
  }
  const nv=P.length/3,N=new Float32Array(nv*3),C=new Float32Array(nv*3),h=cell*.5;
  for(let q=0;q<nv;q++){const x=P[q*3],y=P[q*3+1],z=P[q*3+2];
    let gx=f(x+h,y,z)-f(x-h,y,z),gy=f(x,y+h,z)-f(x,y-h,z),gz=f(x,y,z+h)-f(x,y,z-h);const l=Math.sqrt(gx*gx+gy*gy+gz*gz)||1;
    N[q*3]=gx/l;N[q*3+1]=gy/l;N[q*3+2]=gz/l;
    const c=col(x,y,z);for(let e=0;e<3;e++)C[q*3+e]=Math.pow(c[e],2.2)}
  // make every triangle face along the field gradient
  for(let t=0;t<I.length;t+=3){const a=I[t]*3,b2=I[t+1]*3,c=I[t+2]*3;
    const ux=P[b2]-P[a],uy=P[b2+1]-P[a+1],uz=P[b2+2]-P[a+2],wx=P[c]-P[a],wy=P[c+1]-P[a+1],wz=P[c+2]-P[a+2];
    const fx=uy*wz-uz*wy,fy=uz*wx-ux*wz,fz=ux*wy-uy*wx;
    if(fx*(N[a]+N[b2]+N[c])+fy*(N[a+1]+N[b2+1]+N[c+1])+fz*(N[a+2]+N[b2+2]+N[c+2])<0){const s=I[t+1];I[t+1]=I[t+2];I[t+2]=s}}
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('normal',new THREE.BufferAttribute(N,3));geo.setAttribute('color',new THREE.BufferAttribute(C,3));
  geo.setIndex(nv>65535?new THREE.Uint32BufferAttribute(I,1):new THREE.Uint16BufferAttribute(I,1));
  geo.computeBoundingSphere();return geo;
}
