(()=>{
  let loading
  function readScore(){
    if(!loading)loading=new Promise((resolve,reject)=>{
      const script=document.createElement('script')
      script.src='burger-loop.js'
      script.onload=()=>{
        try {
          const bytes=Uint8Array.from(atob(window.burgerLoop),c=>c.charCodeAt(0))
          resolve(new Int16Array(bytes.buffer))
          delete window.burgerLoop
        }catch(err){reject(err)}
      }
      script.onerror=reject
      document.head.append(script)
    }).catch(err=>{loading=null;throw err})
    return loading
  }

  function addCaptions(video){
    if(!window.VTTCue)return
    const captions=video.addTextTrack('captions','English','en')
    captions.mode='hidden'
    for(const [start,end,text] of [
      [.6,4.2,'If you could design your own electronic instrument, what would it look like?'],
      [4.5,7.4,'At Meeta Lab, we went with a burger.'],
      [7.7,10.9,'We sketched out how to play it, designed the circuits,'],
      [11,13.6,'and modelled each layer in 3D.'],
      [14,16,'No keys, no strings.'],
      [16.3,19.2,'Twist the layers to change the rhythm and tone.'],
      [19.5,22.3,'Swap the filter, or dial in some reverb.'],
      [22.6,26,'Magnets and Hall effect sensors track every twist.'],
      [26.2,29.8,'A built-in processor generates sounds in real time.'],
      [30,32.5,'Add or remove layers to change the effect.'],
      [32.9,36.1,'We 3D printed the parts and assembled them by hand,'],
      [36.2,39.6,'turning our sketch into a working instrument.'],
      [39.9,43.6,'Follow Meeta Lab and let’s bring your ideas to life.']
    ])captions.addCue(new VTTCue(start,end,text))
  }

  function setup(ctx,pcm,levels){
    const buffer=ctx.createBuffer(1,pcm.length,32000)
    const data=buffer.getChannelData(0)
    for(let i=0;i<pcm.length;i++)data[i]=pcm[i]/32768
    const src=ctx.createBufferSource()
    src.buffer=buffer
    src.loop=true
    // Keep the direct signal on a single, uninterrupted loop. The patty adds
    // chorus and two parallel delay taps, as in the 120 BPM hardware sketch.
    const mix=ctx.createGain(),master=ctx.createGain(),safety=ctx.createDynamicsCompressor()
    const tone=ctx.createBiquadFilter(),room=ctx.createConvolver(),wet=ctx.createGain()
    src.connect(mix)
    function tap(time,output){
      const delay=ctx.createDelay(.25)
      delay.delayTime.value=time
      src.connect(delay).connect(output)
      return delay
    }
    const early=ctx.createGain(),late=ctx.createGain(),chorus=ctx.createGain()
    tap(.0625,early)
    tap(.1875,late)
    for(const channel of [early,late,chorus])channel.connect(mix)
    // Crossfade successive voices instead of switching delay lines mid-note.
    const voices=Array.from({length:30},(_,i)=>{
      const voice=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain()
      const delay=tap(.008+(i*13%30)*.00115,voice)
      voice.connect(chorus)
      lfo.frequency.value=.23+(i*7%30)*.015
      depth.gain.value=.0026
      lfo.connect(depth).connect(delay.delayTime)
      lfo.start()
      return voice.gain
    })
    tone.type='highshelf'
    tone.frequency.value=1600
    mix.connect(tone).connect(safety)
    const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.8),ctx.sampleRate)
    let seed=193
    for(let c=0;c<2;c++){
      const data=impulse.getChannelData(c)
      for(let i=Math.round(ctx.sampleRate*.018);i<data.length;i++){
        seed=seed*16807%2147483647
        data[i]=(seed/1073741824-1)*(1-i/data.length)**3
      }
    }
    room.buffer=impulse
    tone.connect(room).connect(wet).connect(safety)
    safety.threshold.value=-8
    safety.knee.value=6
    safety.ratio.value=12
    safety.attack.value=.003
    safety.release.value=.15
    safety.connect(master).connect(ctx.destination)
    master.gain.value=0
    function adjust(i,initial=false){
      const v=levels[i],now=ctx.currentTime
      function set(param,value){
        if(initial&&i!==0)param.value=value
        else param.setTargetAtTime(value,now,.018)
      }
      if(i===0)set(master.gain,v*.82)
      if(i===1){
        set(early.gain,v*.8)
        set(late.gain,v*.8*.8)
        const count=v*voices.length
        voices.forEach((gain,j)=>set(gain,Math.min(1,Math.max(0,count-j))/Math.max(1,count)))
        set(chorus.gain,.4*Math.min(1,count))
      }
      if(i===2)set(wet.gain,v*1.35)
      if(i===3)set(tone.gain,(v-.5)*28)
    }
    levels.forEach((_,i)=>adjust(i,true))
    const started=ctx.currentTime
    src.start(started)
    return {
      adjust,
      position(){return (ctx.currentTime-started)%buffer.duration/buffer.duration}
    }
  }

  window.mountBurger=function(reduce){
    const video=document.querySelector('#burger-film'),live=document.querySelector('.live-test')
    const button=document.querySelector('#burger-play'),status=document.querySelector('#mix-status')
    const root=document.querySelector('.sound-map'),labels=[...root.querySelectorAll('.voice')]
    const wave=document.querySelector('#burger-wave')
    let ctx,mixer,frame,closed=false,progress
    const levels=[.75,.35,0,.5]
    const controls=['Volume','Chorus + Echo','Reverb','Tone']
    const instrument=window.makeInstrument(root,levels,listen,adjust)
    levels.forEach((_,i)=>adjust(i))
    addCaptions(video)
    let localFilm,download,chapter
    // Some static hosts do not serve byte ranges. On those hosts, use a
    // seekable copy only when a visitor requests a chapter.
    async function seekChapter(){
      if(closed||chapter==null)return
      if(!video.readyState){
        video.onloadedmetadata=seekChapter
        video.play().catch(()=>{})
        return
      }
      video.onloadedmetadata=null
      const ranges=video.seekable
      if(!localFilm&&location.protocol!=='file:'&&(!ranges.length||ranges.end(ranges.length-1)<chapter)){
        if(download)return
        video.pause()
        download=new AbortController()
        try{
          const res=await fetch(video.src,{signal:download.signal})
          if(!res.ok)throw new Error('Video unavailable')
          const data=await res.blob()
          if(closed)return
          localFilm=URL.createObjectURL(data)
          video.onloadedmetadata=seekChapter
          video.src=localFilm
          if(chapter!=null)video.play().catch(()=>{})
          return
        }catch{
          if(closed||chapter==null)return
        }finally{download=null}
      }
      video.currentTime=chapter
      chapter=null
      video.play().catch(()=>{})
    }
    for(const btn of document.querySelectorAll('.burger-chapters button')){
      btn.onclick=()=>{
        stop()
        chapter=Number(btn.dataset.time)
        seekChapter()
        video.scrollIntoView({block:'center',behavior:reduce?'instant':'smooth'})
      }
    }
    // Draw an envelope of the actual music, with a second path for playback.
    readScore().then(pcm=>{
      if(closed)return
      let d=''
      for(let i=0;i<160;i++){
        let energy=0
        const size=Math.floor(pcm.length/160)
        for(let j=0;j<size;j++)energy+=(pcm[i*size+j]/32768)**2
        const height=Math.max(2,Math.min(36,Math.sqrt(energy/size)*125))
        d+='M'+(i*5+2)+' '+(38-height)+'v'+(height*2)
      }
      wave.innerHTML='<defs><clipPath id="burger-progress"><rect width="0" height="76"/></clipPath></defs><path stroke="currentColor" opacity=".6" stroke-width="3" d="'+d+'"/><path stroke="var(--accent)" stroke-width="3" clip-path="url(#burger-progress)" d="'+d+'"/>'
      progress=wave.querySelector('rect')
    }).catch(()=>{button.textContent='Retry audio'})

    function draw(){
      if(progress)progress.setAttribute('width',800*mixer.position())
      frame=requestAnimationFrame(draw)
    }
    function adjust(i){
      const percent=Math.round(100*levels[i])
      labels[i].querySelector('span').textContent=controls[i]+' '+percent+'%'
      labels[i].setAttribute('aria-valuenow',percent)
      labels[i].setAttribute('aria-valuetext',percent+'%')
      mixer?.adjust(i)
    }
    function reflect(playing){
      status.textContent=playing?'Turn a rim ↔':'Drag a layer ↔'
      button.textContent=playing?'Stop':'Play mix'
      button.classList.toggle('playing',playing)
    }
    function stop(){
      cancelAnimationFrame(frame)
      progress?.setAttribute('width',0)
      if(ctx)ctx.close().catch(()=>{})
      ctx=mixer=null
      reflect(false)
    }
    async function listen(){
      if(closed)return
      if(ctx){
        if(ctx.state==='suspended')ctx.resume().catch(()=>{})
        return
      }
      chapter=null
      video.pause()
      live.pause()
      reflect(true)
      let current
      try{
        current=ctx=new (window.AudioContext||window.webkitAudioContext)()
        const [,pcm]=await Promise.all([ctx.resume(),readScore()])
        if(ctx!==current||closed)return
        mixer=setup(ctx,pcm,levels)
        if(!reduce)draw()
      }catch(err){
        if(current&&ctx!==current)return
        stop()
        status.textContent='Audio unavailable. Try again.'
      }
    }
    video.onplay=()=>{live.pause();stop()}
    live.onplay=()=>{chapter=null;video.pause();stop()}
    button.onclick=()=>ctx?stop():listen()
    return ()=>{
      closed=true
      download?.abort()
      if(localFilm)URL.revokeObjectURL(localFilm)
      stop()
      instrument.dispose()
      for(const film of [video,live]){
        film.pause()
        film.removeAttribute('src')
        film.load()
      }
    }
  }
})()
