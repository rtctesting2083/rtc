import{u as ae,r as o,j as e}from"./vendor-react-pHS8ZDsC.js";import{L as b}from"./vendor-leaflet-Hb_rACM4.js";import{u as ie,d as oe,e as se}from"./index-blb9hjZd.js";import{G,N as K,b6 as re,b7 as le,R as de,aj as pe,m as ce,f as V,a_ as fe}from"./vendor-icons-Csug0E1f.js";import"./vendor-misc-BjkcW6tZ.js";import"./vendor-qrcode-DYHp6Oyq.js";const h={ON_DELIVERY:{bg:"#16a34a",border:"#15803d",text:"#ffffff",label:"On Delivery",badgeBg:"#dcfce7",badgeText:"#15803d"},ONLINE:{bg:"#2563eb",border:"#1d4ed8",text:"#ffffff",label:"Online / Available",badgeBg:"#dbeafe",badgeText:"#1d4ed8"},AVAILABLE:{bg:"#2563eb",border:"#1d4ed8",text:"#ffffff",label:"Online / Available",badgeBg:"#dbeafe",badgeText:"#1d4ed8"},IDLE:{bg:"#f59e0b",border:"#d97706",text:"#ffffff",label:"Idle / Stationary",badgeBg:"#fef3c7",badgeText:"#b45309"},BUSY:{bg:"#f59e0b",border:"#d97706",text:"#ffffff",label:"Busy",badgeBg:"#fef3c7",badgeText:"#b45309"},OFFLINE:{bg:"#64748b",border:"#475569",text:"#ffffff",label:"Offline / Standby",badgeBg:"#f1f5f9",badgeText:"#475569"}},xe=[{name:"Milanchowk / Traffic Chowk, Butwal",lat:27.6885,lng:83.4429,radius:2.2},{name:"Golpark / Deepnagar, Butwal",lat:27.701,lng:83.461,radius:2},{name:"Amarpath / Kalikanagar, Butwal",lat:27.681,lng:83.451,radius:2},{name:"Manigram / Tilottama",lat:27.632,lng:83.454,radius:3.5},{name:"Bhairahawa (Siddharthanagar)",lat:27.505,lng:83.45,radius:4},{name:"New Road / Asan, Kathmandu",lat:27.7033,lng:85.3117,radius:2},{name:"Thamel / Lazimpat, Kathmandu",lat:27.7154,lng:85.3123,radius:2},{name:"Koteshwor / Tinkune, Kathmandu",lat:27.682,lng:85.349,radius:2.5},{name:"Kalanki / Sitapaila, Kathmandu",lat:27.693,lng:85.281,radius:2.5},{name:"Pulchowk / Jawalakhel, Lalitpur",lat:27.668,lng:85.316,radius:2.5},{name:"Suryabinayak / Sallaghari, Bhaktapur",lat:27.671,lng:85.4298,radius:3},{name:"Lakeside / Baidam, Pokhara",lat:28.2096,lng:83.958,radius:2.5},{name:"Mahendrapool / Chipledhunga, Pokhara",lat:28.225,lng:83.988,radius:2.5},{name:"Narayangarh / Pulchowk, Chitwan",lat:27.6933,lng:84.4233,radius:2.5},{name:"Bharatpur Chowk, Chitwan",lat:27.6833,lng:84.4333,radius:3},{name:"Main Road / Traffic Chowk, Biratnagar",lat:26.4525,lng:87.2718,radius:3},{name:"Bhanuchowk, Dharan",lat:26.8124,lng:87.2834,radius:3},{name:"Tribhuvan Chowk / BP Chowk, Nepalgunj",lat:28.05,lng:81.6167,radius:3.5},{name:"Ghantaghar / Adarshanagar, Birgunj",lat:27.0135,lng:84.8773,radius:3.5},{name:"Main Market, Dhangadhi",lat:28.6852,lng:80.6078,radius:3.5},{name:"Seemachowk, Hetauda",lat:27.4285,lng:85.0328,radius:3},{name:"Mukti Chowk, Birtamod",lat:26.6341,lng:87.9942,radius:3},{name:"Bhanu Chowk, Janakpur",lat:26.7333,lng:85.9333,radius:3},{name:"Tansen, Palpa",lat:27.8667,lng:83.55,radius:3},{name:"Taulihawa, Kapilvastu",lat:27.55,lng:83.05,radius:4},{name:"Parasi (Ramgram), Nawalparasi",lat:27.5333,lng:83.6667,radius:4},{name:"Kawasoti, Nawalpur",lat:27.6333,lng:84.1167,radius:4},{name:"Ghorahi / Tulsipur, Dang",lat:28.0333,lng:82.3,radius:4},{name:"Birendranagar, Surkhet",lat:28.5833,lng:81.6333,radius:4}];function ue(s,x,u,f){const g=(u-s)*Math.PI/180,p=(f-x)*Math.PI/180,n=Math.sin(g/2)*Math.sin(g/2)+Math.cos(s*Math.PI/180)*Math.cos(u*Math.PI/180)*Math.sin(p/2)*Math.sin(p/2);return 6371*2*Math.atan2(Math.sqrt(n),Math.sqrt(1-n))}function _(s){if(s.last_known_location)return s.last_known_location;if(!s.latitude||!s.longitude)return s.branch_name?`${s.branch_name} (Standby)`:"Stationed at Central Hub";const x=Number(s.latitude),u=Number(s.longitude);if(isNaN(x)||isNaN(u))return s.branch_name||"Nepal";let f=null,g=1/0;for(const p of xe){const n=ue(x,u,p.lat,p.lng);n<=p.radius&&n<g&&(g=n,f=p.name)}return f?`${f} (${g<.2?"Current":`~${g.toFixed(1)} km`})`:s.branch_district||s.branch_name?`${s.branch_district||s.branch_name} (${x.toFixed(4)}°N, ${u.toFixed(4)}°E)`:`Nepal (${x.toFixed(4)}°N, ${u.toFixed(4)}°E)`}function ge(s="ONLINE",x=null,u=!1,f=!1,g=48){const p=h[s]||h.ONLINE,n=u?42:34,w=x!=null?Number(x):0;if(f){const T=`
      <div style="
        position: relative;
        width: ${n}px;
        height: ${n+24}px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        cursor: pointer;
        pointer-events: auto;
      ">
        <!-- Floating 3D Beacon -->
        <div style="
          transform: rotateX(-${g}deg) translateY(-6px);
          transform-origin: center bottom;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
        ">
          ${s==="ON_DELIVERY"?`
            <div style="
              position: absolute;
              width: ${n+14}px;
              height: ${n+14}px;
              border-radius: 50%;
              background: ${p.bg};
              opacity: 0.4;
              animation: pulse 1.6s infinite;
            "></div>
          `:""}
          <div style="
            width: ${n}px;
            height: ${n}px;
            background: linear-gradient(135deg, ${p.bg} 0%, ${p.border} 100%);
            border: 2.5px solid #ffffff;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 8px 18px rgba(0,0,0,0.45);
            transform: rotate(${w}deg);
            transition: transform 0.3s ease;
          ">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="3 11 22 2 13 21 11 13 3 11"></polygon>
            </svg>
          </div>
        </div>

        <!-- 3D Altitude Stem -->
        <div style="
          width: 2.5px;
          height: 14px;
          background: linear-gradient(180deg, ${p.bg} 0%, rgba(255,255,255,0.7) 100%);
          box-shadow: 0 0 4px rgba(0,0,0,0.3);
        "></div>

        <!-- Ground Radar Pulse & Shadow -->
        <div style="
          width: 22px;
          height: 10px;
          border-radius: 50%;
          background: radial-gradient(ellipse at center, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 75%);
          box-shadow: 0 0 10px ${p.bg};
        "></div>
      </div>
    `;return b.divIcon({className:"rtc-rider-marker-3d",html:T,iconSize:[n,n+24],iconAnchor:[n/2,n+24],popupAnchor:[0,-(n+24)]})}const y=`
    <div style="
      position: relative;
      width: ${n}px;
      height: ${n}px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    ">
      ${s==="ON_DELIVERY"?`
        <div style="
          position: absolute;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: ${p.bg};
          opacity: 0.35;
          animation: pulse 1.8s infinite;
        "></div>
      `:""}
      <div style="
        width: ${n-6}px;
        height: ${n-6}px;
        background: ${p.bg};
        border: 2.5px solid #ffffff;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 3px 10px rgba(0,0,0,0.35);
        transform: rotate(${w}deg);
        transition: transform 0.3s ease;
      ">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="3 11 22 2 13 21 11 13 3 11"></polygon>
        </svg>
      </div>
    </div>
  `;return b.divIcon({className:"rtc-rider-marker",html:y,iconSize:[n,n],iconAnchor:[n/2,n/2],popupAnchor:[0,-n/2]})}function we(){var O,F;const{branches:s=[]}=ie(),x=ae(),u=o.useRef(null),f=o.useRef(null),g=o.useRef(null),p=o.useRef(null),[n,w]=o.useState([]),[y,T]=o.useState(!0),[a,B]=o.useState(null),[E,be]=o.useState(!0),[A,he]=o.useState(15),[me,Y]=o.useState(new Date),[l,H]=o.useState(!1),[m,Z]=o.useState(48),[c,j]=o.useState("street"),[z,U]=o.useState(""),[I,q]=o.useState("all"),[N,J]=o.useState("all"),[R,Q]=o.useState(!0),C=o.useCallback(async()=>{try{const t=await oe.getLiveGpsFleet({branch_id:I!=="all"?I:void 0,duty_status:N!=="all"?N:void 0});t&&t.success&&Array.isArray(t.live_riders)&&(w(t.live_riders),Y(new Date))}catch(t){console.error("Error fetching live riders:",t)}finally{T(!1)}},[I,N]);o.useEffect(()=>{if(C(),!E)return;const t=setInterval(C,A*1e3);return()=>clearInterval(t)},[C,E,A]),o.useEffect(()=>{if(!u.current||f.current)return;const t=b.map(u.current,{center:[27.7172,85.324],zoom:8,zoomControl:!1});return p.current=b.layerGroup().addTo(t),g.current=b.layerGroup().addTo(t),b.control.zoom({position:"bottomright"}).addTo(t),f.current=t,()=>{t.remove(),f.current=null}},[]),o.useEffect(()=>{const t=p.current;t&&(t.clearLayers(),c==="satellite"?(b.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:"&copy; Esri, Maxar, Earthstar Geographics"}).addTo(t),b.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png",{maxZoom:19,subdomains:"abcd",opacity:.9}).addTo(t)):c==="topo"?b.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",{maxZoom:17,attribution:"&copy; OpenTopoMap contributors"}).addTo(t):c==="dark"?b.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",{maxZoom:19,subdomains:"abcd",attribution:"&copy; CartoDB"}).addTo(t):b.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap contributors"}).addTo(t))},[c]),o.useEffect(()=>{const t=f.current,d=g.current;if(!t||!d)return;d.clearLayers();const r=[];n.forEach(i=>{var W,P;if(!i.latitude||!i.longitude)return;const v=Number(i.latitude),k=Number(i.longitude);if(isNaN(v)||isNaN(k))return;r.push([v,k]);const L=(a==null?void 0:a.rider_id)===i.rider_id,$=b.marker([v,k],{icon:ge(i.duty_status,i.heading,L,l,m),zIndexOffset:L?1e3:0}),D=_(i);$.on("click",()=>{B({...i,last_known_location:D})}),$.bindTooltip(`
        <div style="font-family: inherit; font-size: 11.5px; padding: 4px 6px; min-width: 140px;">
          <div style="font-weight: 700; color: #0f172a;">${i.rider_name||`Rider #${i.rider_id}`}</div>
          <div style="color: ${((W=h[i.duty_status])==null?void 0:W.border)||"#2563eb"}; font-size: 10.5px; font-weight: 600;">
            ${((P=h[i.duty_status])==null?void 0:P.label)||i.duty_status}
            ${i.speed_kmh?` • ${i.speed_kmh} km/h`:""}
          </div>
          <div style="margin-top: 3px; font-size: 10px; color: #475569; display: flex; align-items: center; gap: 3px;">
            <span>📍 ${D}</span>
          </div>
        </div>
      `,{offset:[0,l?-34:-18],direction:"top"}),$.bindPopup(`
        <div style="font-family: inherit; font-size: 12px; min-width: 190px; padding: 4px 2px;">
          <div style="font-weight: 700; font-size: 13.5px; color: #0f172a;">${i.rider_name||`Rider #${i.rider_id}`}</div>
          <div style="font-size: 11px; color: #64748b; margin-bottom: 6px;">
            ${i.vehicle_type?i.vehicle_type.toUpperCase():"BIKE"} ${i.vehicle_number?`(${i.vehicle_number})`:""}
          </div>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 8px; margin-bottom: 6px;">
            <div style="font-size: 10px; color: #64748b; font-weight: 600;">LAST KNOWN LOCATION</div>
            <div style="font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px;">
              📍 ${D}
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 2px;">
              Coordinates: ${v.toFixed(4)}°N, ${k.toFixed(4)}°E
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; font-size: 11px; color: #334155; margin-bottom: 6px;">
            <span>Battery: <strong>${i.battery_level!==null?`${i.battery_level}%`:"N/A"}</strong></span>
            <span>Speed: <strong>${i.speed_kmh||0} km/h</strong></span>
          </div>

          ${i.active_tracking_number?`
            <div style="font-size: 10.5px; color: #dc2626; font-weight: 600; padding: 3px 6px; background: #fef2f2; border-radius: 4px;">
              Order: ${i.active_tracking_number}
            </div>
          `:""}
        </div>
      `),$.addTo(d)}),r.length>0&&y&&t.fitBounds(r,{padding:[50,50],maxZoom:13})},[n,a,y,l,m]);const X=t=>{const d=_(t);B({...t,last_known_location:d}),f.current&&t.latitude&&t.longitude&&f.current.flyTo([t.latitude,t.longitude],16,{duration:1.2})},ee=()=>{if(!f.current)return;const t=n.filter(r=>r.latitude&&r.longitude);if(t.length===0)return;const d=t.map(r=>[Number(r.latitude),Number(r.longitude)]);f.current.fitBounds(d,{padding:[60,60],maxZoom:14})},te=()=>{const t=!l;H(t),t&&c==="street"&&j("satellite")},M=o.useMemo(()=>n.filter(t=>{if(z){const d=z.toLowerCase(),r=(t.rider_name||"").toLowerCase(),i=(t.rider_phone||"").toLowerCase(),v=(t.branch_name||"").toLowerCase(),k=(t.active_tracking_number||"").toLowerCase(),L=(t.last_known_location||_(t)).toLowerCase();if(!r.includes(d)&&!i.includes(d)&&!v.includes(d)&&!k.includes(d)&&!L.includes(d))return!1}return!0}),[n,z]);o.useMemo(()=>[{value:"all",label:"All Branches"},...(s||[]).filter(t=>t&&t.status!=="inactive"&&t.status!=="disabled").map(t=>({value:String(t.id),label:t.name,subtext:t.district?`(${t.district})`:null}))],[s]);const ne=o.useMemo(()=>[{value:"all",label:"All Duty Statuses"},{value:"ON_DELIVERY",label:"🟢 On Delivery"},{value:"ONLINE",label:"🔵 Online / Available"},{value:"IDLE",label:"🟡 Idle / Busy"},{value:"OFFLINE",label:"⚪ Offline / Standby"}],[]),S=o.useMemo(()=>{const t={total:n.length,onDelivery:0,online:0,idle:0,offline:0};return n.forEach(d=>{const r=String(d.duty_status||"").toUpperCase();r==="ON_DELIVERY"?t.onDelivery++:r==="ONLINE"||r==="AVAILABLE"?t.online++:r==="IDLE"||r==="BUSY"?t.idle++:t.offline++}),t},[n]);return e.jsxs("div",{style:{display:"flex",flexDirection:"column",height:"calc(100vh - 72px)",minHeight:"620px",position:"relative",background:"#f8fafc",overflow:"hidden"},children:[e.jsxs("div",{style:{background:"#ffffff",borderBottom:"1px solid #e2e8f0",padding:"10px 18px",display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:"12px",zIndex:40},children:[e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:"12px"},children:[e.jsx("div",{style:{width:"38px",height:"38px",borderRadius:"10px",background:l?"linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)":"linear-gradient(135deg, #dc2626 0%, #991b1b 100%)",color:"#ffffff",display:"flex",alignItems:"center",justifyContent:"center",boxShadow:l?"0 0 14px rgba(37,99,235,0.45)":"none",transition:"all 0.3s ease"},children:l?e.jsx(G,{size:20}):e.jsx(K,{size:20})}),e.jsxs("div",{children:[e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:"8px"},children:[e.jsx("h1",{style:{fontSize:"17px",fontWeight:700,margin:0,color:"var(--text-main, #0f172a)"},children:"Live Fleet GPS Tracking"}),l&&e.jsxs("span",{style:{background:"#dbeafe",color:"#1d4ed8",fontSize:"10px",fontWeight:700,padding:"2px 8px",borderRadius:"12px",border:"1px solid #bfdbfe"},children:["🌐 3D PERSPECTIVE ACTIVE (",m,"°)"]})]}),e.jsx("p",{style:{fontSize:"11px",color:"#64748b",margin:0},children:"Real-time rider coordinates, last known locations, and aerial transit tracking across Nepal."})]})]}),e.jsxs("div",{style:{display:"flex",alignItems:"center",gap:"10px",flexWrap:"wrap"},children:[e.jsxs("div",{style:{display:"inline-flex",alignItems:"center",gap:"12px",background:"#f1f5f9",padding:"6px 14px",borderRadius:"8px",fontSize:"11.5px",fontWeight:600},children:[e.jsxs("span",{style:{color:"#0f172a"},children:["Total Fleet: ",e.jsx("strong",{children:S.total})]}),e.jsxs("span",{style:{color:"#16a34a"},children:["● On Delivery: ",e.jsx("strong",{children:S.onDelivery})]}),e.jsxs("span",{style:{color:"#2563eb"},children:["● Online: ",e.jsx("strong",{children:S.online})]}),S.idle>0&&e.jsxs("span",{style:{color:"#d97706"},children:["● Idle: ",e.jsx("strong",{children:S.idle})]})]}),e.jsxs("button",{type:"button",onClick:te,style:{height:"34px",padding:"0 12px",borderRadius:"8px",fontSize:"12px",fontWeight:700,display:"inline-flex",alignItems:"center",gap:"6px",cursor:"pointer",border:l?"1.5px solid #2563eb":"1px solid #cbd5e1",background:l?"linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)":"#ffffff",color:l?"#ffffff":"#0f172a",boxShadow:l?"0 2px 10px rgba(37,99,235,0.35)":"none",transition:"all 0.2s ease"},children:[l?e.jsx(re,{size:14}):e.jsx(G,{size:14}),e.jsx("span",{children:l?"3D View: ON":"Make 3D View"})]}),l&&e.jsx("div",{style:{display:"inline-flex",background:"#f1f5f9",padding:"2px",borderRadius:"8px",border:"1px solid #e2e8f0"},children:[{angle:35,label:"35° Low"},{angle:48,label:"48° Iso"},{angle:60,label:"60° Deep"}].map(t=>e.jsx("button",{type:"button",onClick:()=>Z(t.angle),style:{padding:"4px 8px",fontSize:"11px",fontWeight:600,borderRadius:"6px",border:"none",cursor:"pointer",background:m===t.angle?"#2563eb":"transparent",color:m===t.angle?"#ffffff":"#64748b",transition:"all 0.15s ease"},children:t.label},t.angle))}),e.jsxs("div",{style:{display:"inline-flex",background:"#f1f5f9",padding:"2px",borderRadius:"8px",border:"1px solid #e2e8f0"},children:[e.jsx("button",{type:"button",onClick:()=>j("street"),title:"Standard Street Map",style:{padding:"5px 8px",borderRadius:"6px",fontSize:"11px",fontWeight:600,border:"none",cursor:"pointer",background:c==="street"?"#ffffff":"transparent",color:c==="street"?"#0f172a":"#64748b",boxShadow:c==="street"?"0 1px 3px rgba(0,0,0,0.1)":"none"},children:"Street"}),e.jsx("button",{type:"button",onClick:()=>j("satellite"),title:"3D Satellite Aerial",style:{padding:"5px 8px",borderRadius:"6px",fontSize:"11px",fontWeight:600,border:"none",cursor:"pointer",background:c==="satellite"?"#ffffff":"transparent",color:c==="satellite"?"#0f172a":"#64748b",boxShadow:c==="satellite"?"0 1px 3px rgba(0,0,0,0.1)":"none"},children:"🌍 Satellite"}),e.jsx("button",{type:"button",onClick:()=>j("topo"),title:"3D Topographic Terrain",style:{padding:"5px 8px",borderRadius:"6px",fontSize:"11px",fontWeight:600,border:"none",cursor:"pointer",background:c==="topo"?"#ffffff":"transparent",color:c==="topo"?"#0f172a":"#64748b",boxShadow:c==="topo"?"0 1px 3px rgba(0,0,0,0.1)":"none"},children:"⛰️ Topo"}),e.jsx("button",{type:"button",onClick:()=>j("dark"),title:"Night Fleet Dark View",style:{padding:"5px 8px",borderRadius:"6px",fontSize:"11px",fontWeight:600,border:"none",cursor:"pointer",background:c==="dark"?"#0f172a":"transparent",color:c==="dark"?"#38bdf8":"#64748b",boxShadow:c==="dark"?"0 1px 3px rgba(0,0,0,0.1)":"none"},children:"Dark"})]}),e.jsxs("button",{type:"button",className:"btn-secondary",onClick:ee,style:{height:"34px",padding:"0 10px",fontSize:"11.5px",borderRadius:"6px",display:"inline-flex",alignItems:"center",gap:"4px"},children:[e.jsx(le,{size:13}),"Fit Fleet"]}),e.jsxs("button",{type:"button",className:"btn-secondary",onClick:C,disabled:y,style:{height:"34px",padding:"0 10px",fontSize:"11.5px",borderRadius:"6px",display:"inline-flex",alignItems:"center",gap:"4px"},children:[e.jsx(de,{size:13,className:y?"spin":""}),"Refresh"]})]})]}),e.jsxs("div",{style:{flex:1,position:"relative",width:"100%",height:"100%",overflow:"hidden",perspective:l?"1200px":"none",perspectiveOrigin:"50% 60%",background:l?"#090d16":"#e2e8f0"},children:[l&&e.jsx("div",{style:{position:"absolute",top:0,left:0,right:0,height:"160px",background:"linear-gradient(180deg, rgba(9, 13, 22, 0.95) 0%, rgba(9, 13, 22, 0.5) 45%, rgba(9, 13, 22, 0) 100%)",zIndex:25,pointerEvents:"none",display:"flex",alignItems:"flex-start",justifyContent:"center",paddingTop:"12px"},children:e.jsxs("span",{style:{fontSize:"11px",color:"#94a3b8",background:"rgba(15, 23, 42, 0.75)",border:"1px solid rgba(255, 255, 255, 0.1)",padding:"3px 12px",borderRadius:"16px",backdropFilter:"blur(6px)",letterSpacing:"0.4px"},children:["🌐 3D Perspective Mode Active • Pitch: ",m,"° • Aerial Imagery"]})}),e.jsx("div",{ref:u,style:{width:"100%",height:"100%",transform:l?`rotateX(${m}deg) scale(1.14) translateY(-10px)`:"none",transformOrigin:"50% 65%",transition:"transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1)",boxShadow:l?"0 30px 80px rgba(0,0,0,0.6)":"none"}}),e.jsxs("button",{type:"button",onClick:()=>Q(!R),style:{position:"absolute",top:"16px",left:R?"324px":"16px",zIndex:35,background:"#ffffff",border:"1px solid #cbd5e1",borderRadius:"8px",padding:"6px 10px",fontSize:"11px",fontWeight:600,cursor:"pointer",boxShadow:"0 2px 8px rgba(0,0,0,0.12)",display:"flex",alignItems:"center",gap:"4px",color:"#334155",transition:"left 0.25s ease"},children:[e.jsx(pe,{size:13}),R?"Hide Fleet":"Show Fleet"]}),R&&e.jsxs("div",{style:{position:"absolute",top:"16px",left:"16px",bottom:"16px",width:"300px",background:"rgba(255, 255, 255, 0.96)",backdropFilter:"blur(10px)",borderRadius:"12px",border:"1px solid rgba(203, 213, 225, 0.85)",boxShadow:"0 8px 30px rgba(0,0,0,0.15)",zIndex:30,display:"flex",flexDirection:"column",overflow:"hidden",animation:"fadeIn 0.2s ease"},children:[e.jsxs("div",{style:{padding:"12px 14px",borderBottom:"1px solid #e2e8f0",background:"#ffffff"},children:[e.jsxs("div",{style:{position:"relative",marginBottom:"8px"},children:[e.jsx(ce,{size:13,style:{position:"absolute",left:"10px",top:"9px",color:"#94a3b8"}}),e.jsx("input",{type:"text",placeholder:"Search rider, location, phone...",value:z,onChange:t=>U(t.target.value),style:{width:"100%",padding:"6px 10px 6px 28px",fontSize:"11.5px",borderRadius:"6px",border:"1px solid #cbd5e1",outline:"none"}})]}),e.jsxs("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"6px"},children:[e.jsx(se,{value:I,onChange:t=>q(t),branches:(s||[]).filter(t=>t&&t.status!=="inactive"&&t.status!=="disabled"),showAllOption:!0,allLabel:"All Branches",allValue:"all",placeholder:"Filter branch...",height:"30px"}),e.jsx("select",{value:N,onChange:t=>J(t.target.value),style:{fontSize:"11px",padding:"4px 6px",borderRadius:"6px",border:"1px solid #cbd5e1",background:"#ffffff",outline:"none"},children:ne.map(t=>e.jsx("option",{value:t.value,children:t.label},t.value))})]})]}),e.jsx("div",{style:{flex:1,overflowY:"auto",padding:"8px"},children:M.length===0?e.jsxs("div",{style:{padding:"30px 16px",textAlign:"center",color:"#94a3b8",fontSize:"12px"},children:[e.jsx(V,{size:28,style:{opacity:.35,margin:"0 auto 8px"}}),e.jsx("div",{children:"No couriers found matching filters."})]}):M.map(t=>{const d=(a==null?void 0:a.rider_id)===t.rider_id,r=h[t.duty_status]||h.ONLINE,i=_(t);return e.jsxs("div",{onClick:()=>X(t),style:{padding:"10px 12px",borderRadius:"8px",marginBottom:"6px",background:d?"#eff6ff":"#ffffff",border:d?"1.5px solid #3b82f6":"1px solid #e2e8f0",cursor:"pointer",transition:"all 0.15s ease",boxShadow:d?"0 2px 6px rgba(59,130,246,0.15)":"none"},children:[e.jsxs("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"3px"},children:[e.jsx("div",{style:{fontWeight:700,fontSize:"13px",color:"#0f172a"},children:t.rider_name||`Rider #${t.rider_id}`}),e.jsx("span",{style:{fontSize:"9.5px",fontWeight:700,padding:"1px 6px",borderRadius:"10px",background:r.badgeBg,color:r.badgeText},children:r.label})]}),e.jsxs("div",{style:{marginTop:"4px",marginBottom:"5px",padding:"4px 6px",borderRadius:"5px",background:t.latitude?"#f0fdf4":"#f8fafc",border:t.latitude?"1px solid #bbf7d0":"1px solid #e2e8f0",fontSize:"11px",color:t.latitude?"#15803d":"#64748b",display:"flex",alignItems:"flex-start",gap:"4px"},children:[e.jsx(V,{size:12,style:{flexShrink:0,marginTop:"2px",color:t.latitude?"#16a34a":"#94a3b8"}}),e.jsx("span",{style:{fontWeight:600,lineHeight:1.3},children:i})]}),e.jsxs("div",{style:{fontSize:"10.5px",color:"#64748b",display:"flex",alignItems:"center",gap:"8px",flexWrap:"wrap"},children:[e.jsxs("span",{children:["🏢 ",t.branch_name||"Central Hub"]}),t.speed_kmh!==null&&e.jsxs("span",{style:{fontWeight:600,color:"#334155"},children:["🚀 ",t.speed_kmh," km/h"]}),t.battery_level!==null&&e.jsxs("span",{style:{color:"#64748b"},children:["🔋 ",t.battery_level,"%"]})]}),t.active_tracking_number&&e.jsxs("div",{style:{marginTop:"5px",padding:"3px 6px",borderRadius:"4px",background:"#fef2f2",color:"#991b1b",fontSize:"10px",display:"flex",alignItems:"center",justifyContent:"space-between"},children:[e.jsxs("span",{children:["Order: ",e.jsx("strong",{children:t.active_tracking_number})]}),e.jsx("span",{style:{fontSize:"9px",textTransform:"uppercase"},children:t.active_shipment_status||"Delivering"})]}),e.jsxs("div",{style:{marginTop:"5px",fontSize:"9.5px",color:"#94a3b8",display:"flex",justifyContent:"space-between",alignItems:"center"},children:[e.jsxs("span",{children:["Phone: ",t.rider_phone||"N/A"]}),t.latitude&&t.longitude?e.jsx("span",{style:{color:"#16a34a",fontWeight:600},children:t.minutes_since_ping!==null?t.minutes_since_ping<=1?"● Live now":`${Math.round(t.minutes_since_ping)}m ago`:"● Live"}):e.jsx("span",{style:{color:"#94a3b8",fontStyle:"italic"},children:"Awaiting Signal"})]})]},t.rider_id)})})]}),a&&e.jsxs("div",{style:{position:"absolute",bottom:"24px",right:"24px",width:"330px",maxWidth:"calc(100vw - 48px)",background:"#ffffff",borderRadius:"12px",border:"1px solid #cbd5e1",boxShadow:"0 10px 35px rgba(0,0,0,0.22)",zIndex:30,padding:"16px",animation:"fadeIn 0.2s ease"},children:[e.jsxs("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:"10px"},children:[e.jsxs("div",{children:[e.jsx("div",{style:{fontSize:"15px",fontWeight:700,color:"#0f172a"},children:a.rider_name}),e.jsxs("div",{style:{fontSize:"11px",color:"#64748b"},children:["ID: #",a.rider_id," • ",a.rider_phone]})]}),e.jsx("button",{type:"button",onClick:()=>B(null),style:{background:"#f1f5f9",border:"none",borderRadius:"50%",width:"24px",height:"24px",cursor:"pointer",fontSize:"12px",color:"#64748b"},children:"✕"})]}),e.jsxs("div",{style:{background:"#f0fdf4",border:"1px solid #bbf7d0",borderRadius:"8px",padding:"8px 10px",marginBottom:"10px"},children:[e.jsx("div",{style:{fontSize:"10px",color:"#15803d",fontWeight:700,textTransform:"uppercase",letterSpacing:"0.3px"},children:"📍 Last Known Location Name"}),e.jsx("div",{style:{fontSize:"13px",fontWeight:700,color:"#0f172a",marginTop:"2px"},children:_(a)}),a.latitude&&e.jsxs("div",{style:{fontSize:"10px",color:"#16a34a",marginTop:"2px"},children:["GPS: ",Number(a.latitude).toFixed(4),"° N, ",Number(a.longitude).toFixed(4),"° E",a.accuracy_meters?` (±${Math.round(a.accuracy_meters)}m)`:""]})]}),e.jsxs("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"8px",fontSize:"11.5px",marginBottom:"12px"},children:[e.jsxs("div",{style:{background:"#f8fafc",padding:"6px 8px",borderRadius:"6px"},children:[e.jsx("div",{style:{color:"#64748b",fontSize:"10px"},children:"Duty Status"}),e.jsx("strong",{style:{color:(O=h[a.duty_status])==null?void 0:O.bg},children:(F=h[a.duty_status])==null?void 0:F.label})]}),e.jsxs("div",{style:{background:"#f8fafc",padding:"6px 8px",borderRadius:"6px"},children:[e.jsx("div",{style:{color:"#64748b",fontSize:"10px"},children:"Current Speed"}),e.jsx("strong",{style:{color:"#0f172a"},children:a.speed_kmh!==null?`${a.speed_kmh} km/h`:"0 km/h"})]}),e.jsxs("div",{style:{background:"#f8fafc",padding:"6px 8px",borderRadius:"6px"},children:[e.jsx("div",{style:{color:"#64748b",fontSize:"10px"},children:"Branch Hub"}),e.jsx("strong",{style:{color:"#0f172a"},children:a.branch_name||"Central Hub"})]}),e.jsxs("div",{style:{background:"#f8fafc",padding:"6px 8px",borderRadius:"6px"},children:[e.jsx("div",{style:{color:"#64748b",fontSize:"10px"},children:"Vehicle"}),e.jsxs("strong",{style:{color:"#0f172a"},children:[a.vehicle_type||"Motorcycle"," ",a.vehicle_number?`(${a.vehicle_number})`:""]})]})]}),a.active_tracking_number&&e.jsxs("div",{style:{background:"#eff6ff",border:"1px solid #bfdbfe",borderRadius:"8px",padding:"8px 10px",marginBottom:"12px",fontSize:"11.5px"},children:[e.jsxs("div",{style:{color:"#1e40af",fontWeight:600,display:"flex",justifyContent:"space-between"},children:[e.jsx("span",{children:"Active Delivery:"}),e.jsx("span",{children:a.active_tracking_number})]}),a.active_recipient_name&&e.jsxs("div",{style:{color:"#3b82f6",fontSize:"11px",marginTop:"2px"},children:["Recipient: ",a.active_recipient_name]})]}),e.jsxs("div",{style:{display:"flex",gap:"8px"},children:[e.jsxs("button",{type:"button",className:"btn-primary",onClick:()=>x(`/company/gps/reports?rider_id=${a.rider_id}`),style:{flex:1,fontSize:"11.5px",padding:"7px 10px",borderRadius:"6px",display:"flex",alignItems:"center",justifyContent:"center",gap:"4px"},children:[e.jsx(K,{size:13}),"Trip History"]}),a.active_shipment_id&&e.jsxs("button",{type:"button",className:"btn-secondary",onClick:()=>x(`/company/gps/reports?tab=shipment&shipment_id=${a.active_shipment_id}`),style:{fontSize:"11.5px",padding:"7px 10px",borderRadius:"6px",display:"flex",alignItems:"center",gap:"4px"},children:[e.jsx(fe,{size:13}),"Waybill Trail"]})]})]})]})]})}export{we as CompanyGpsLiveMapPage,we as default};
