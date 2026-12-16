(()=>{
  let engine
  function three(){
    if(!engine)engine=new Promise((resolve,reject)=>{
      const script=document.createElement('script')
      script.src='three.min.js'
      script.onload=()=>resolve(window.THREE)
      script.onerror=reject
      document.head.append(script)
    })
    return engine
  }

  // Five separate solids. All dimensions are relative to the bun radius.
  function build(T,stack){
    const {PI,sin,cos}=Math,tau=2*PI
    const layers=Array.from({length:5},(_,i)=>{
      const layer=new T.Group()
      layer.userData.voice=i
      stack.add(layer)
      return layer
    })
    // The spindle and magnetic contacts stay put while the outer shell turns.
    const rims=layers.slice(0,4).map(layer=>{
      const rim=new T.Group()
      layer.add(rim)
      return rim
    })
    let seed=112
    const rand=()=>((seed=16807*seed%2147483647)/2147483647)
    const noise=new T.DataTexture(Uint8Array.from({length:256*256*4},()=>rand()*255),256,256)
    noise.wrapS=noise.wrapT=T.RepeatWrapping
    noise.repeat.set(2,1)
    noise.needsUpdate=true
    function material(color,grain=0,roughness=.56,metalness=0){
      return new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,...(grain?{bumpMap:noise,bumpScale:grain}:{})})
    }
    const bread=material(0xe3a267,.013),toast=material(0xb56736,.015)
    const brown=material(0x663024,.053,.48),char=material(0x371b19,.028)
    const green=material(0x7ea34b,.024,.41),pickle=material(0x425b2b,.018)
    const yellow=material(0xffb537,.028,.49),amber=material(0xd68227,.02)
    const dark=material(0x30292a),gold=material(0xffbf60,0,.27,.38)
    const steel=material(0xd3ccc3,0,.32,.43)
    function mesh(i,geo,mat,x=0,y=0,z=0){
      const obj=new T.Mesh(geo,mat)
      obj.position.set(x,y,z)
      layers[i].add(obj)
      return obj
    }
    function turn(i,mat,profile,deform){
      const geo=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),144)
      if(deform){
        const pos=geo.attributes.position
        for(let j=0;j<pos.count;j++){
          const a=Math.floor(j/profile.length)*tau/144
          const [r,y]=deform(a,...profile[j%profile.length],j%profile.length)
          pos.setXYZ(j,r*sin(a),y,r*cos(a))
        }
        geo.computeVertexNormals()
      }
      const shell=mesh(i,geo,mat)
      if(rims[i])rims[i].add(shell)
    }
    function ring(i,r,y,width,mat){
      mesh(i,new T.TorusGeometry(r,width,10,112),mat,0,y).rotation.x=PI/2
    }
    function disc(i,r,y,h,mat,x=0,z=0){
      return mesh(i,new T.CylinderGeometry(r,r,h,80),mat,x,y,z)
    }
    function box(i,w,h,d,mat,x,y,z){
      return mesh(i,new T.BoxGeometry(w,h,d),mat,x,y,z)
    }
    function connector(i,y,mat){
      disc(i,.48,y,.055,mat)
      ring(i,.427,y+.026,.009,mat)
      disc(i,.315,y+.029,.014,mat)
      box(i,.54,.023,.083,dark,0,y+.04,0)
      for(let n=-3;n<=3;n++)disc(i,n%3===0?.038:.019,y+.055,.012,n%3===0?steel:gold,n*.073)
      for(let side of [-1,1]){
        disc(i,.056,y+.034,.017,steel,0,side*.366)
        disc(i,.036,y+.044,.006,dark,0,side*.366)
      }
    }

    // Smooth cap with a recessed volume dial.
    turn(0,bread,[[0,-.2],[.9,-.2],[.96,-.185],[.99,-.15],[1,-.103],[.992,-.047],[.965,.018],[.92,.082],[.86,.14],[.78,.191],[.69,.232],[.59,.26],[.542,.264],[.536,.239],[0,.239]])
    ring(0,.532,.253,.012,toast)
    turn(0,bread,[[0,.247],[.505,.247],[.518,.268],[.503,.293],[.42,.309],[.29,.32],[.15,.328],[0,.33]])
    const tick=box(0,.033,.018,.113,dark,0,.306,.393)
    tick.rotation.x=.18
    rims[0].add(tick)
    disc(0,.81,-.208,.028,toast)
    // Widened patty with an uneven, knurled perimeter.
    const profile=[[0,-.105],[.72,-.105],[.84,-.114],[.938,-.108],[.98,-.071],[.994,-.028],[.997,.033],[.98,.074],[.93,.098],[.84,.099],[.73,.085],[0,.085]]
    turn(1,brown,profile,(a,r,y,j)=>{
      const noise=.028*sin(9*a)+.017*cos(15*a)+.024*sin(5*a+.3)+.013*cos(33*a)
      return [r+(noise+.024*rand())*r**3,y+(.017*sin(a*7)+.025*(rand()-.5))*r**4]
    })
    disc(1,.727,.074,.055,char)
    ring(1,.66,.103,.015,brown)
    for(let i=0;i<45;i++){
      const a=tau*i/45
      const groove=box(1,.01,.006,.053,brown,.593*sin(a),.105,.593*cos(a))
      groove.rotation.y=a
      rims[1].add(groove)
    }
    connector(1,.119,brown)
    // Ruffled double-sided lettuce, with shallow branching folds.
    turn(2,green,[[0,-.058],[.59,-.058],[.72,-.053],[.86,-.04],[.98,-.034],[1.055,-.012],[1.07,.006],[1.049,.024],[.99,.035],[.94,.045],[.86,.05],[.8,.054],[.72,.056],[.62,.058],[0,.058]],
      (a,r,y)=>{
        const f=Math.max(0,(r-.57)*2)
        return [r+f*(.059*sin(5*a)+.026*cos(9*a)+.021*sin(17*a)),y+f*(.094*sin(6*a+1.7*r)+.061*sin(4*a)+.045*cos(11*a+3*r)+.019*cos(24*a-8*r))]
      })
    disc(2,.615,.046,.053,pickle)
    ring(2,.552,.076,.008,green)
    connector(2,.096,pickle)
    // Wedges on a machined pineapple ring.
    disc(3,.922,0,.182,amber)
    for(let j=0;j<18;j++){
      const a=j*tau/18,b=tau/18-.019,rad=.968+rand()*.025
      const slice=new T.Shape()
      slice.absarc(0,0,rad,a,a+b,false)
      slice.absarc(0,0,.54,a+b,a,true)
      slice.closePath()
      const geo=new T.ExtrudeGeometry(slice,{depth:.169,bevelEnabled:true,bevelThickness:.019,bevelSize:.012,bevelSegments:3,curveSegments:9})
      const wedge=mesh(3,geo,j%4===2?amber:yellow,0,-.084,0)
      wedge.rotation.x=-PI/2
      rims[3].add(wedge)
    }
    connector(3,.11,amber)
    turn(4,bread,[[0,-.217],[.72,-.217],[.825,-.205],[.89,-.184],[.94,-.139],[.979,-.068],[.995,.02],[.998,.095],[.988,.119],[.96,.127],[0,.127]])
    disc(4,.84,-.22,.022,toast)
    ring(4,.81,.13,.011,toast)
    disc(4,.75,.13,.012,toast)
    connector(4,.152,bread)
    for(let i=0;i<42;i++){
      const a=tau*i/42
      disc(4,.018,.14,.009,dark,.637*sin(a),.637*cos(a))
    }
    for(let i=-3;i<4;i++)box(4,.02,.055,.022,toast,.05*i,-.026,.99-.0013*i*i)
    const ivory=new T.MeshBasicMaterial({color:0xfff6dc})
    // Small rim inlays make even the nearly circular parts readable in motion.
    for(let i=0;i<4;i++){
      const shell=rims[i].children[0].geometry
      for(let n=0;n<3;n++){
        const a=n*tau/3+(i===3?PI/18:0)
        const dot=mesh(i,new T.SphereGeometry(.034,16,10),ivory)
        if(i===3)dot.position.set(.983*sin(a),0,.983*cos(a))
        else{
          // Sample the actual edge so the index stays inset even on ruffled leaves.
          const pos=shell.attributes.position,count=shell.parameters.points.length
          const start=48*n*count
          let edge=start
          for(let k=start;k<start+count;k++){
            if(Math.hypot(pos.getX(k),pos.getZ(k))>Math.hypot(pos.getX(edge),pos.getZ(edge)))edge=k
          }
          dot.position.fromBufferAttribute(pos,edge)
        }
        dot.rotation.y=a
        dot.scale.z=.72
        rims[i].add(dot)
      }
    }
    return {layers,rims,noise}
  }

  window.makeInstrument=(root,levels,listen,adjust)=>{
    const canvas=root.querySelector('canvas'),labels=[...root.querySelectorAll('.voice')]
    const still=labels.map((label,i)=>{
      const part=document.createElement('div')
      part.className='model-part'
      part.setAttribute('aria-hidden','true')
      part.style.setProperty('--line',label.style.getPropertyValue('--row'))
      part.style.setProperty('--part',(2.5+19*i)/.81+'%')
      root.append(part)
      return part
    })
    const angles=levels.map(()=>0)
    const tau=Math.PI*2
    let renderer,camera,scene,layers,rims,noise,group,ray,frame,down,hover=-1,closed=false,unit=0
    function resize(){
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(!w||!h)return
      const guide=root.querySelector('.sound-guides')
      unit=Math.min(guide.getBoundingClientRect().width/.74,h*.48)
      if(!renderer)return
      renderer.setSize(w,h,false)
      Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2})
      camera.updateProjectionMatrix()
      group.scale.setScalar(unit*.5)
      layers.forEach((p,i)=>p.position.y=(2-i)*.19*h/(unit*.5))
      render()
    }
    function render(){
      frame=0
      if(!renderer||closed)return
      renderer.render(scene,camera)
    }
    const hit=e=>{
      const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
      if(renderer){
        ray.setFromCamera({x:x*2-1,y:1-y*2},camera)
        const item=ray.intersectObjects(layers,true)[0]
        if(item){
          let layer=item.object.parent
          while(layer.parent!==group)layer=layer.parent
          return layer.userData.voice
        }
      }
      const i=Math.round((y-.12)/.19)
      return i>=0&&i<5&&Math.abs(y-.12-i*.19)<.089&&Math.abs(x-.5)*r.width<=unit*.52?i:-1
    }
    function aim(i){
      if(hover===i||down)return
      hover=i
      labels.forEach((label,n)=>label.classList.toggle('aim',n===i))
    }
    function turn(i,delta){
      // An endless encoder can turn past either limit without wrapping the sound.
      angles[i]=(angles[i]+delta*tau)%tau
      const direction=i===1?-1:1
      levels[i]=Math.min(1,Math.max(0,levels[i]+direction*delta))
      adjust(i)
      if(renderer){
        rims[i].rotation.y=angles[i]
        if(!frame)frame=requestAnimationFrame(render)
      }else{
        still[i].style.setProperty('--x',50+35*Math.sin(angles[i])+'%')
        still[i].style.setProperty('--y',50+22*Math.cos(angles[i])+'%')
      }
    }
    function begin(e,i){
      if(down||e.button!==0||!e.isPrimary||i<0||i>=levels.length)return
      aim(i)
      down={id:e.pointerId,i,x:e.clientX,moved:false,travel:Math.max(155,unit*1.35)}
      e.currentTarget.setPointerCapture(e.pointerId)
      labels[i].classList.add('turning')
      still[i].classList.add('selected')
      if(e.pointerType!=='touch')listen()
    }
    function move(e){
      if(!down){
        if(e.pointerType==='mouse'&&e.currentTarget===canvas)aim(hit(e))
        return
      }
      if(down.id!==e.pointerId)return
      const dx=e.clientX-down.x
      if(!dx||(!down.moved&&Math.abs(dx)<3))return
      down.x=e.clientX
      down.moved=true
      listen()
      turn(down.i,dx/down.travel)
    }
    function end(e){
      if(!down||down.id!==e.pointerId)return
      labels[down.i].classList.remove('turning')
      still[down.i].classList.remove('selected')
      down=null
      if(e.type==='pointerup'&&e.pointerType==='touch')listen()
      aim(e.type==='pointerup'&&e.pointerType==='mouse'?hit(e):-1)
    }
    for(const target of [canvas,...labels.slice(0,levels.length)]){
      target.onpointerdown=e=>begin(e,target===canvas?hit(e):labels.indexOf(target))
      target.onpointermove=move
      target.onpointerup=target.onpointercancel=target.onlostpointercapture=end
      target.onpointerleave=()=>aim(-1)
    }
    labels.slice(0,levels.length).forEach((label,i)=>{
      label.onpointerenter=label.onfocus=()=>aim(i)
      label.onblur=()=>aim(-1)
      label.onkeydown=e=>{
        if(down)return
        const sign=i===1?-1:1,step=e.shiftKey ? .01 : .05
        const delta={ArrowLeft:-step,ArrowRight:step,ArrowUp:step*sign,ArrowDown:-step*sign,
          Home:-levels[i]*sign,End:(1-levels[i])*sign}[e.key]
        if(delta===undefined)return
        e.preventDefault()
        listen()
        turn(i,delta)
      }
    })
    const watch=new ResizeObserver(resize)
    watch.observe(root)
    three().then(T=>{
      if(closed)return
      renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
      renderer.setPixelRatio(Math.min(2,devicePixelRatio||1))
      scene=new T.Scene()
      camera=new T.OrthographicCamera(-1,1,1,-1,.1,4000)
      camera.position.z=1400
      ray=new T.Raycaster()
      group=new T.Group()
      scene.add(group,new T.HemisphereLight(0xfffaf4,0xf0d6c7,1.49))
      for(const [x,y,z,power,color] of [[-4,6,4,2.12,0xfff3e2],[4,2,2,.88,0xc3daff],[1,4,-4,2.4,0xfff4d8]]){
        const light=new T.DirectionalLight(color,power)
        light.position.set(x,y,z)
        scene.add(light)
      }
      ;({layers,rims,noise}=build(T,group))
      layers.forEach((layer,i)=>layer.rotation.set(.229,-.4+(i-2)*.17,0,'XYZ'))
      rims.forEach((rim,i)=>rim.rotation.y=angles[i])
      resize()
      root.classList.add('rendered')
    }).catch(()=>{
      if(closed)return
      renderer?.dispose();renderer=null
      root.classList.add('static-model')
      resize()
    })
    return {
      dispose(){
        closed=true
        watch.disconnect()
        cancelAnimationFrame(frame)
        group?.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
        noise?.dispose();renderer?.dispose()
      }
    }
  }
})()
