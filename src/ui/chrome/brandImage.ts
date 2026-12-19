// Decode only as an image. Neither uploaded markup nor a file URL enters the save.
export async function brandImage(file:File){
  if(!file.size || file.size>2*1024*1024) throw Error('size');
  const bytes=new Uint8Array(await file.arrayBuffer());
  let blob:Blob;
  if(bytes.length>=24 && bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10'){
    const view=new DataView(bytes.buffer);
    if(Math.max(view.getUint32(16),view.getUint32(20))>4096) throw Error('size');
    blob=new Blob([bytes],{type:'image/png'});
  }else{
    const text=new TextDecoder().decode(bytes);
    if(/<!DOCTYPE|<!ENTITY|@import|url\(\s*['"]?(?!#)/i.test(text)) throw Error('svg');
    const doc=new DOMParser().parseFromString(text,'image/svg+xml');
    const root=doc.documentElement;
    if(root.localName!=='svg'||root.namespaceURI!=='http://www.w3.org/2000/svg'||
       doc.querySelector('parsererror,script,foreignObject,iframe,animate,animateMotion,animateTransform,set,image,filter')||
       doc.getElementsByTagName('*').length>4000) throw Error('svg');
    for(const node of doc.querySelectorAll('*')){
      for(const a of node.attributes){
        if(/^on/i.test(a.localName)||(a.localName==='href'&&!a.value.startsWith('#')))throw Error('svg');
      }
    }
    const box=root.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number);
    const w=Number.parseFloat(root.getAttribute('width')||''),h=Number.parseFloat(root.getAttribute('height')||'');
    if(!box && w>0 && h>0)root.setAttribute('viewBox','0 0 '+w+' '+h);
    root.setAttribute('width','512');root.setAttribute('height','512');
    blob=new Blob([new XMLSerializer().serializeToString(root)],{type:'image/svg+xml'});
  }
  const url=URL.createObjectURL(blob);
  try{
    const img=new Image();
    img.src=url;
    await img.decode();
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
    for(const n of [192,144,112,88,64]){
      canvas.width=canvas.height=n;
      ctx.imageSmoothingQuality='high';
      const factor=n/Math.max(img.naturalWidth,img.naturalHeight);
      const w=img.naturalWidth*factor,h=img.naturalHeight*factor;
      ctx.drawImage(img,(n-w)/2,(n-h)/2,w,h);
      const png=canvas.toDataURL('image/png');
      if(png.length>33000)continue;
      const {data}=ctx.getImageData(0,0,n,n);
      let visible=0,light=0,dark=0;
      for(let i=0;i<data.length;i+=4){
        if(data[i+3]<30)continue;
        visible++;
        if(data[i]+data[i+1]+data[i+2]>700)light++;
        if(data[i]+data[i+1]+data[i+2]<65)dark++;
      }
      if(!visible)throw Error('empty');
      // Photographic marks need luminance as well as alpha when etched.
      const opaque=visible>n*n*.95;
      const shape=!opaque?'alpha':light>visible*.32?'paper':dark>visible*.32?'black':'photo';
      return {png,shape};
    }
    throw Error('size');
  }finally{URL.revokeObjectURL(url)}
}
