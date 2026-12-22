import {round} from './data.js';

function bounds(lines,key){
    let low=Infinity,high=-Infinity;
    for(const line of lines) for(const p of line.points){
        low=Math.min(low,p[key]);
        high=Math.max(high,p[key]);
    }
    return [low,high];
}

export function histogram(points) {
    let [lo,hi]=bounds([{points}],'y');
    if(!points.length) return [];
    const n=Math.min(20,Math.ceil(Math.sqrt(points.length)));
    const width=hi===lo?1:(hi-lo)/n;
    const bins=Array.from({length:hi===lo?1:n},(_,i)=>({x:lo+(i+.5)*width,y:0,width}));
    for(const p of points) bins[Math.min(bins.length-1,Math.floor((p.y-lo)/width))].y++;
    return bins;
}

// Keep extrema in each time bucket for drawing only.
export function thin(points,width){
    if(points.length<=2*width) return points;
    const result=[];
    const size=Math.ceil(points.length/width);
    for(let i=0;i<points.length;i+=size){
        let min=i,max=i;
        for(let j=i;j<Math.min(i+size,points.length);j++){
            if(points[j].y<points[min].y) min=j;
            if(points[j].y>points[max].y) max=j;
            if(points[j].gap) result.push(points[j]);
        }
        result.push(points[Math.min(min,max)],points[Math.max(min,max)]);
    }
    return result.sort((a,b)=>a.t-b.t);
}

export function draw(canvas,lines,options){
    const {type,events,threshold,xLabel,unit,source}=options;
    const hist=type==='分布', scatter=type==='散布',bar=type==='棒'||hist;
    if(hist) lines=lines.map(l=>({...l,points:histogram(l.points)}));
    const w=Math.max(300,canvas.clientWidth), h=canvas.clientHeight;
    const scale=Math.min(2,devicePixelRatio||1);
    canvas.width=w*scale;canvas.height=h*scale;
    const ctx=canvas.getContext('2d');
    ctx.scale(scale,scale);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
    ctx.font='bold 14px system-ui';
    let left=15,top=23;
    for(const l of lines){
        const text=l.name+'  '+round(l.points.at(-1)?.y)+(hist?' 件':unit);
        if(left>15 && left+ctx.measureText(text).width>w-20){top+=21;left=15;}
        ctx.fillStyle=l.color;
        ctx.fillText(text,left,top,w-30);
        left+=ctx.measureText(text).width+20;
    }
    ctx.fillStyle='#415672';ctx.font='13px system-ui';
    ctx.fillText(source,15,h-9,w*.44);
    ctx.textAlign='right';
    ctx.fillText(hist?lines[0].name+' → 件数':xLabel,w-15,h-9,w*.49);
    const L=66,R=w-22,T=top+26,B=h-49;
    let [xmin,xmax]=bounds(lines,'x'), [min,max]=bounds(lines,'y');
    canvas.probe=null;
    if(!Number.isFinite(min)){
        ctx.textAlign='center';ctx.fillText(scatter?'同じ行に両方の値が必要です':'更新待ち ・ センサの条件を確認',w/2,h/2);return;
    }
    if(hist){xmin-=lines[0].points[0].width/2;xmax+=lines[0].points[0].width/2;}
    if(!hist && !scatter && options.timeRange) [xmin,xmax]=options.timeRange;
    if(xmin===xmax){xmin-=.5;xmax+=.5;}
    if(bar||type==='面'){min=Math.min(0,min);max=Math.max(0,max);}
    if(!hist && threshold!=null){min=Math.min(min,threshold);max=Math.max(max,threshold);}
    const pad=(max-min)*.09||1;
    min=hist?0:options.min??min-pad;
    max=hist?max+pad:options.max??max+pad;
    if(max<=min){ctx.fillText('縦軸の範囲を確認',R,h/2);return;}
    const X=x=>L+(x-xmin)/(xmax-xmin)*(R-L);
    const Y=y=>B-(y-min)/(max-min)*(B-T);
    const segment=(x,y,u,v)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();};
    if(['数値','メーター'].includes(type)){
        const l=lines[0],v=l.points.at(-1).y;
        ctx.fillStyle=l.color;ctx.textAlign='center';ctx.font='bold 44px system-ui';
        ctx.fillText(round(v)+' '+unit,w/2,h/2,w-40);
        if(type==='メーター'){
            const [a,b]=options.range && options.min==null && options.max==null?options.range:[min,max];
            ctx.fillStyle='#e6ecf5';ctx.fillRect(30,h/2+16,w-60,16);
            ctx.fillStyle=l.color;ctx.fillRect(30,h/2+16,(w-60)*Math.max(0,Math.min(1,(v-a)/(b-a))),16);
            ctx.font='14px system-ui';ctx.fillText(round(a),40,h/2+55);ctx.fillText(round(b),w-40,h/2+55);
        }
        return;
    }
    const nx=Math.min(6,Math.max(2,Math.floor((R-L)/90)));
    ctx.strokeStyle='#dae3ef';
    for(let i=0;i<=4;i++){
        const y=T+(B-T)*i/4;
        segment(L,y,R,y);
        ctx.fillText(round(max-(max-min)*i/4),L-8,y+4,54);
    }
    ctx.textAlign='center';
    for(let i=0;i<=nx;i++){
        const x=L+(R-L)*i/nx;
        segment(x,T,x,B);
        ctx.fillText(round(xmin+(xmax-xmin)*i/nx),x,B+20,52);
    }
    ctx.save();ctx.beginPath();ctx.rect(L-1,T-1,R-L+2,B-T+2);ctx.clip();
    const tips=[];
    if(!hist && !scatter){
        ctx.strokeStyle='#8998ac';ctx.setLineDash([3,4]);
        for(const e of events.slice(-150)){
            if(e.t<xmin||e.t>xmax) continue;
            const x=X(e.t);segment(x,T,x,B);
            ctx.fillText('◆',x,T+10);
            tips.push({x,y:T+10,text:round(e.t)+' 秒 '+e.note});
        }
    }
    if(!hist && threshold!=null){
        ctx.setLineDash([6,4]);ctx.strokeStyle='#c03d1c';ctx.fillStyle='#fff0df88';
        ctx.fillRect(L,T,R-L,Y(threshold)-T);
        segment(L,Y(threshold),R,Y(threshold));
        ctx.fillStyle='#a33716';ctx.fillText('基準 '+threshold,R-45,Y(threshold)-4);
    }
    for(const line of lines){
        ctx.setLineDash(line.dash?[7,4]:[]);
        ctx.strokeStyle=ctx.fillStyle=line.color;ctx.lineWidth=2.3;
        const pts=scatter?line.points.filter((_,i)=>i%Math.ceil(line.points.length/4000)===0):thin(line.points,Math.ceil(R-L));
        ctx.beginPath();
        let prev;
        for(const p of pts){
            const x=X(p.x),y=Y(p.y);
            const text=hist?round(p.x-p.width/2)+' 〜 '+round(p.x+p.width/2)+'：'+p.y+' 件':
                line.name+'　'+round(p.t)+' 秒　'+(scatter?round(p.x)+' → ':'')+round(p.y)+unit;
            tips.push({x,y,text});
            if(bar){
                const width=hist?p.width*(R-L)/(xmax-xmin):Math.min(40,(R-L)/pts.length);
                ctx.fillRect(x-width*.45,Y(0),Math.max(1,width*.9),y-Y(0));
            } else if(scatter||pts.length===1){
                ctx.beginPath();ctx.arc(x,y,3.5,0,2*Math.PI);ctx.fill();
            } else {
                if(!prev||p.gap) ctx.moveTo(x,y);
                else {
                    if(type==='階段') ctx.lineTo(x,prev.y);
                    ctx.lineTo(x,y);
                    if(type==='面'){
                        const area=new Path2D();
                        area.moveTo(prev.x,Y(0));area.lineTo(prev.x,prev.y);area.lineTo(x,y);area.lineTo(x,Y(0));
                        ctx.globalAlpha=.2;ctx.fill(area);ctx.globalAlpha=1;
                    }
                }
            }
            prev={x,y};
        }
        if(!bar&&!scatter) ctx.stroke();
    }
    ctx.restore();
    canvas.probe=(x,y)=>{
        let best=Infinity,result='';
        for(const p of tips){
            const distance=(x-p.x)**2+(y-p.y)**2;
            if(distance<best){best=distance;result=p.text;}
        }
        return result;
    };
}
