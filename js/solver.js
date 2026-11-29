function solvePlan(cfg){
  const t0=Date.now(),DN=['Sat','Sun','Mon','Tue','Wed','Thu','Fri'],PN=['Clinical','Admin'];
  const set=cfg.set,P=cfg.places,M=cfg.people,nP=P.length,nM=M.length,notes=[];
  const q=s=>'\u2068'+s+'\u2069';
  const act=[],isAct=new Uint8Array(7);
  cfg.days.forEach((d,i)=>{if(d.on){act.push(i);isAct[i]=1}});
  const done=x=>Object.assign({places:[],issues:notes,hard:notes.filter(n=>n.h).length,cost:0,changes:0,counts:{},targets:{},ms:Date.now()-t0},x);
  if(!nP){notes.push({h:0,m:'Add at least one place to plan.'});return done()}
  if(!act.length){notes.push({h:1,m:'No active days this week.'});return done()}
  let sd=(cfg.seed>>>0)||1;
  const rnd=()=>{sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const H=1000,WP=60,WK=60,WT=40,WB=15,WS=3,WN=2,WL=45,WF=14,WG=50,WD=50,SB=[0,8,25][set.stab]||0,WC=cfg.ease?Math.min(3,SB):SB;
  const cons=set.cons|0,prox=set.prox|0,strictT=!!set.strictT,favD=set.favD==null?1:set.favD|0,genS=set.genS!==0,capS=set.capS!==0,DV={near:0,mid:1,far:2},DL=['near','mid','far'];
  const mi={},pi={};M.forEach((m,i)=>mi[m.id]=i);P.forEach((p,i)=>pi[p.id]=i);
  const cap=cfg.days.map(d=>d.cap==null?set.cap:d.cap);
  const G=M.map(m=>m.g==='m'?1:0);
  const off=M.map(m=>{let b=0;for(let d=0;d<7;d++)if(!m.on||m.off.indexOf(d)>=0)b|=1<<d;return b});
  const canGo=M.map((m,i)=>act.some(d=>!(off[i]>>d&1)));
  const proxDay=new Uint8Array(7);(set.proxDays||[]).forEach(d=>proxDay[d]=1);
  const forbid=new Uint8Array(nM*nP),dist=new Int8Array(nM*nP),ban=new Uint8Array(nM*nM),hasNear=new Uint8Array(nM),withP=[],pins=[],wants=[];
  for(let m=0;m<nM;m++)for(let p=0;p<nP;p++)dist[m*nP+p]=DV[P[p].dist]==null?1:DV[P[p].dist];
  cfg.rules.forEach(r=>{
    const a=mi[r.a],st=r.s===0?2:1;if(a==null)return;
    if(r.t==='not'||r.t==='with'){const b=mi[r.b];if(b==null||b===a)return;if(r.t==='not')ban[a*nM+b]=ban[b*nM+a]=st;else withP.push([a,b,st]);return}
    const p=pi[r.b];if(p==null)return;
    if(r.t==='pin')(st===1?pins:wants).push([a,p]);
    else if(r.t==='ban')forbid[a*nP+p]=st;
    else if(r.t==='near')dist[a*nP+p]=0;
    else if(r.t==='far')dist[a*nP+p]=2;
  });
  for(let m=0;m<nM;m++)for(let p=0;p<nP;p++)if(!dist[m*nP+p])hasNear[m]=1;
  const fav=M.map(m=>favD&&DV[m.fav]!=null?DV[m.fav]:-1),favH=M.map(m=>m.favS==null?+(favD===2):+(m.favS===1));
  const sStart=[],sPool=[],sPlace=[],gRule=[],emptyW=[],fixed=new Int8Array(nP);
  P.forEach((p,i)=>{
    const def=set.team[p.type]||[2,1],c=p.c==null?def[0]:p.c,a=p.a==null?def[1]:p.a;
    sStart.push(sPool.length);
    for(let k=0;k<c+a;k++){sPool.push(k<c?0:1);sPlace.push(i)}
    gRule.push(!p.gender||p.gender==='def'?set.gender:p.gender);
    emptyW.push(H*(set.favor===p.type?1.6:.9));
    fixed[i]=-1;
    if(p.day>=0){if(isAct[p.day])fixed[i]=p.day;else notes.push({h:0,m:q(p.name)+': '+DN[p.day]+' is switched off, so its day was picked automatically.'})}
  });
  const nS=sPool.length;sStart.push(nS);
  const byPool=[[],[]];M.forEach((m,i)=>byPool[m.pool].push(i));
  const tgt=new Float64Array(nM),expl=new Uint8Array(nM);
  for(let k=0;k<2;k++){
    let tot=0,ex=0,na=0;
    for(let s=0;s<nS;s++)if(sPool[s]===k)tot++;
    byPool[k].forEach(i=>{if(M[i].target!=null){expl[i]=1;tgt[i]=M[i].target;ex+=M[i].target}else if(canGo[i])na++});
    const t=na?Math.max(0,(tot-ex)/na):0;
    byPool[k].forEach(i=>{if(!expl[i])tgt[i]=canGo[i]?t:0});
  }
  const B=cfg.base,baseDay=new Int8Array(nP).fill(-1),baseHas=new Uint8Array(nP),baseIn=new Uint8Array(nP*nM),baseList=P.map(()=>[]);
  if(B)P.forEach((p,i)=>{
    if(B.day[p.id]==null)return;
    baseHas[i]=1;baseDay[i]=B.day[p.id];
    (B.team[p.id]||[]).forEach(id=>{const m=mi[id];if(m!=null){baseIn[i*nM+m]=1;baseList[i].push(m)}});
  });
  const stick=!!B&&WC>0;
  const pinTeam=new Int16Array(nS).fill(-1),lock=new Uint8Array(nS);
  pins.forEach(([a,p])=>{
    let ok=false;
    for(let s=sStart[p];s<sStart[p+1];s++)if(pinTeam[s]===a)ok=true;
    if(!ok)for(let s=sStart[p];s<sStart[p+1];s++)if(pinTeam[s]<0&&sPool[s]===M[a].pool){pinTeam[s]=a;lock[s]=1;ok=true;break}
    if(!ok)notes.push({h:1,m:q(M[a].name)+' cannot be pinned to '+q(P[p].name)+': no '+PN[M[a].pool]+' seat left there.'});
  });
  const team=new Int16Array(nS),day=new Int8Array(nP),cnt=new Int16Array(nM),dc=new Int16Array(nM*8),perDay=new Int16Array(7);
  const inPlace=(p,m)=>{for(let s=sStart[p];s<sStart[p+1];s++)if(team[s]===m)return true;return false};
  function ev(R){
    let c=0;cnt.fill(0);dc.fill(0);perDay.fill(0);
    for(let p=0;p<nP;p++){
      const d=day[p],s0=sStart[p],s1=sStart[p+1];let nm=0,nf=0,e0=0,e1=0;perDay[d]++;
      for(let s=s0;s<s1;s++){
        const m=team[s];
        if(m<0){if(sPool[s])e1++;else e0++;continue}
        cnt[m]++;dc[m*8+d]++;
        if(G[m])nm++;else nf++;
        if(off[m]>>d&1){c+=H;if(R)R.push({h:1,m:q(M[m].name)+' is off on '+DN[d]+' but placed at '+q(P[p].name)+'.'})}
        const fb=forbid[m*nP+p];
        if(fb){c+=fb===1?H:WL;if(R)R.push({h:fb===1?1:0,m:q(M[m].name)+(fb===1?' is barred from ':' would rather skip ')+q(P[p].name)+'.'})}
        const v=dist[m*nP+p],fv=fav[m];
        if(prox&&proxDay[d]&&(v===2||(v&&hasNear[m]))){c+=prox===2?H:WP;if(R)R.push({h:prox===2?1:0,m:q(P[p].name)+' is not a near place for '+q(M[m].name)+' on '+DN[d]+'.'})}
        else c+=(v-1)*WN;
        if(fv>=0&&v!==fv){const g=v>fv?v-fv:fv-v;c+=g*(favH[m]?H:WF);if(R)R.push({h:favH[m],m:q(M[m].name)+' favors '+DL[fv]+' places, '+q(P[p].name)+' is '+DL[v]+'.'})}
        if(stick&&baseHas[p]&&!baseIn[p*nM+m])c+=WC;
        for(let t=s+1;t<s1;t++){const o=team[t],bn=o>=0?ban[m*nM+o]:0;if(bn){c+=bn===1?H:WL;if(R)R.push({h:bn===1?1:0,m:q(M[m].name)+' and '+q(M[o].name)+(bn===1?' must not share ':' would rather not share ')+q(P[p].name)+'.'})}}
      }
      const e=e0+e1;
      if(e){c+=e*emptyW[p];if(R)R.push({h:1,m:q(P[p].name)+' is short: '+[e0&&e0+' '+PN[0],e1&&e1+' '+PN[1]].filter(Boolean).join(' + ')+(e>1?' seats':' seat')+' empty.'})}
      else if(s1-s0>1){
        const g=gRule[p],lo=nm<nf?nm:nf;let gv=0;
        if(g==='std')gv=lo>1?lo-1:1-lo;else if(g==='mix')gv=lo?0:1;else if(g==='m')gv=nf;else if(g==='f')gv=nm;
        if(gv){c+=gv*(genS?H:WG);if(R)R.push({h:genS?1:0,m:q(P[p].name)+': gender mix not met ('+nm+'M + '+nf+'F).'})}
      }
      for(let w=0;w<withP.length;w++){
        const wa=withP[w][0],wb=withP[w][1];let a=0,b=0;
        for(let s=s0;s<s1;s++){if(team[s]===wa)a=1;else if(team[s]===wb)b=1}
        if(a!==b){const ws=withP[w][2];c+=ws===1?H:WL;if(R)R.push({h:ws===1?1:0,m:q(M[wa].name)+' and '+q(M[wb].name)+(ws===1?' must stay together (':' would rather stay together (')+q(P[p].name)+').'})}
      }
      if(stick&&baseHas[p]&&baseDay[p]!==d)c+=WC*2;
    }
    for(let i=0;i<act.length;i++){
      const d=act[i],n=perDay[d];
      if(n>cap[d]){c+=(capS?H:WD)*(n-cap[d]);if(R)R.push({h:capS?1:0,m:DN[d]+' holds '+n+' places, over its max of '+cap[d]+'.'})}
      c+=WS*n*n;
    }
    for(let m=0;m<nM;m++){
      const b=m*8;
      for(let d=0;d<7;d++){
        const n=dc[b+d];if(!n)continue;
        if(n>1){c+=H*(n-1);if(R)R.push({h:1,m:q(M[m].name)+' has '+n+' places on '+DN[d]+'.'})}
        if(cons&&dc[b+d+1]){c+=cons===2?H:WK;if(R)R.push({h:cons===2?1:0,m:q(M[m].name)+' visits back-to-back ('+DN[d]+' → '+DN[d+1]+').'})}
      }
      const dv=cnt[m]-tgt[m];
      if(expl[m]){if(dv){c+=strictT?H*(dv<0?-dv:dv):WT*dv*dv;if(R)R.push({h:strictT?1:0,m:q(M[m].name)+' gets '+cnt[m]+' visit'+(cnt[m]===1?'':'s')+', target '+tgt[m]+'.'})}}
      else c+=WB*dv*dv;
    }
    for(let w=0;w<wants.length;w++)if(!inPlace(wants[w][1],wants[w][0])){c+=WL;if(R)R.push({h:0,m:q(M[wants[w][0]].name)+' would rather be at '+q(P[wants[w][1]].name)+'.'})}
    return c;
  }
  function init(ub){
    const ld=new Int8Array(7);
    for(let p=0;p<nP;p++)if(fixed[p]>=0){day[p]=fixed[p];ld[fixed[p]]++}
    for(let p=0;p<nP;p++)if(fixed[p]<0){
      let d=-1;
      if(ub&&baseDay[p]>=0&&isAct[baseDay[p]])d=baseDay[p];
      else{let bv=1e9;for(let i=0;i<act.length;i++){const x=act[i],v=ld[x]+(ld[x]>=cap[x]?10:0)+rnd()*.9;if(v<bv){bv=v;d=x}}}
      day[p]=d;ld[d]++;
    }
    team.set(pinTeam);
    if(ub)for(let p=0;p<nP;p++)for(let j=0;j<baseList[p].length;j++){
      const m=baseList[p][j];if(inPlace(p,m))continue;
      for(let s=sStart[p];s<sStart[p+1];s++)if(team[s]<0&&sPool[s]===M[m].pool){team[s]=m;break}
    }
    for(let s=0;s<nS;s++)if(team[s]<0){const pl=byPool[sPool[s]];if(!pl.length)continue;const m=pl[rnd()*pl.length|0];if(!inPlace(sPlace[s],m))team[s]=m}
  }
  const free=[];for(let s=0;s<nS;s++)if(!lock[s])free.push(s);
  const autoP=[];for(let p=0;p<nP;p++)if(fixed[p]<0)autoP.push(p);
  const canDay=autoP.length>0&&act.length>1,nF=free.length,nA=autoP.length;
  const N=[20000,60000,160000][set.effort-1]||60000,RS=[2,3,5][set.effort-1]||3;
  let best=Infinity;const bestT=new Int16Array(nS),bestD=new Int8Array(nP);
  for(let r=0;r<RS;r++){
    const ub=stick&&r===0;init(ub);
    let cur=ev(null);
    if(cur<best){best=cur;bestT.set(team);bestD.set(day)}
    if(!nF&&!canDay)break;
    let T=ub?30:240;const al=Math.pow(.2/T,1/N);
    for(let i=0;i<N;i++,T*=al){
      const x=rnd();let nc;
      if(canDay&&(x>.86||!nF)){
        const p=autoP[rnd()*nA|0],od=day[p];
        if(x>.94&&nA>1){
          const p2=autoP[rnd()*nA|0],d2=day[p2];if(d2===od)continue;
          day[p]=d2;day[p2]=od;nc=ev(null);
          if(nc<=cur||rnd()<Math.exp((cur-nc)/T))cur=nc;else{day[p]=od;day[p2]=d2}
        }else{
          const nd=act[rnd()*act.length|0];if(nd===od)continue;
          day[p]=nd;nc=ev(null);
          if(nc<=cur||rnd()<Math.exp((cur-nc)/T))cur=nc;else day[p]=od;
        }
      }else if(!nF)continue;
      else if(x<.5){
        const s=free[rnd()*nF|0],pl=byPool[sPool[s]],k=rnd()*(pl.length+1)|0,nm=k===pl.length?-1:pl[k],om=team[s];
        if(nm===om||(nm>=0&&inPlace(sPlace[s],nm)))continue;
        team[s]=nm;nc=ev(null);
        if(nc<=cur||rnd()<Math.exp((cur-nc)/T))cur=nc;else team[s]=om;
      }else{
        const s=free[rnd()*nF|0],t=free[rnd()*nF|0];
        if(sPool[s]!==sPool[t]||sPlace[s]===sPlace[t])continue;
        const a=team[s],b=team[t];
        if(a===b||(a>=0&&inPlace(sPlace[t],a))||(b>=0&&inPlace(sPlace[s],b)))continue;
        team[s]=b;team[t]=a;nc=ev(null);
        if(nc<=cur||rnd()<Math.exp((cur-nc)/T))cur=nc;else{team[s]=a;team[t]=b}
      }
      if(cur<best){best=cur;bestT.set(team);bestD.set(day)}
    }
  }
  team.set(bestT);day.set(bestD);
  const R=[],cost=ev(R);
  let changes=0;
  if(B)for(let p=0;p<nP;p++)if(baseHas[p]){
    if(baseDay[p]!==day[p])changes++;
    for(let s=sStart[p];s<sStart[p+1];s++)if(team[s]>=0&&!baseIn[p*nM+team[s]])changes++;
  }
  const counts={},targets={};
  M.forEach((m,i)=>{counts[m.id]=cnt[i];targets[m.id]=Math.round(tgt[i]*10)/10});
  const issues=notes.concat(R).sort((a,b)=>b.h-a.h);
  return{
    places:P.map((p,i)=>{const t=[],pl=[];for(let s=sStart[i];s<sStart[i+1];s++){t.push(team[s]<0?null:M[team[s]].id);pl.push(sPool[s])}return{id:p.id,day:day[i],team:t,pools:pl}}),
    issues,hard:issues.filter(n=>n.h).length,cost:Math.round(cost),changes,counts,targets,ms:Date.now()-t0
  };
}
if(typeof document==='undefined'&&typeof self!=='undefined')self.onmessage=e=>self.postMessage(solvePlan(e.data));
