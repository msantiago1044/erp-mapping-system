import { useEffect, useState } from 'react';
import './App.css';

// 1. PANEL GERENCIAL GLOBAL
const PanelGerenciaPersonal = () => {
  const [empleados, setEmpleados] = useState([]);
  const [form, setForm] = useState({ nombre: '', email: '', pass: '', rol: 'RESIDENTE_OBRA', cargo: '' });
  const cargar = async () => { const res = await fetch('http://localhost:3000/api/admin/usuarios'); setEmpleados(await res.json()); };
  useEffect(() => { cargar(); }, []);
  const crearEmpleado = async (e) => { e.preventDefault(); const res = await fetch('http://localhost:3000/api/admin/usuarios', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }); if(res.ok){ alert('Empleado Contratado'); setForm({ nombre: '', email: '', pass: '', rol: 'RESIDENTE_OBRA', cargo: '' }); cargar(); } else { alert('Error al crear'); } };
  const toggleEstado = async (id, estadoActual) => { if (!confirm(`¿Seguro deseas cambiar el estado?`)) return; await fetch(`http://localhost:3000/api/admin/usuarios/${id}/estado`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activo: !estadoActual }) }); cargar(); };
  return (
    <div style={{ padding: '20px', background: 'white', borderRadius: '10px', marginBottom: '20px', borderLeft: '5px solid #0d6efd' }}>
      <h3 style={{ color: '#0d6efd', marginTop: 0 }}>👥 Base de Datos Global de Empleados</h3>
      <div style={{ background: '#e7f1ff', padding: '15px', borderRadius: '8px', marginBottom: '20px' }}>
        <h4 style={{ marginTop: 0 }}>+ Contratar Nuevo</h4>
        <form onSubmit={crearEmpleado} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
          <input placeholder="Nombre" value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} required style={{ padding: '8px' }} />
          <input placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required style={{ padding: '8px' }} />
          <input placeholder="Password" value={form.pass} onChange={e => setForm({ ...form, pass: e.target.value })} required style={{ padding: '8px' }} />
          <input placeholder="Cargo" value={form.cargo} onChange={e => setForm({ ...form, cargo: e.target.value })} required style={{ padding: '8px' }} />
          <select value={form.rol} onChange={e => setForm({ ...form, rol: e.target.value })} style={{ padding: '8px' }}><option value="RESIDENTE_OBRA">Operativo</option><option value="DIRECTOR_PROYECTOS">Director Proyectos</option><option value="GERENTE_GENERAL">Gerencia</option><option value="TALENTO_HUMANO">RRHH</option><option value="LIDER_SIG">SIG</option><option value="ANALISTA_COMPRAS">Compras</option></select>
          <button type="submit" style={{ background: '#0d6efd', color: 'white', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>CONTRATAR</button>
        </form>
      </div>
      <table width="100%" border="1" style={{ borderCollapse: 'collapse', borderColor: '#eee', fontSize: '14px' }}><thead><tr style={{ background: '#f8f9fa' }}><th>Nombre</th><th>Cargo</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{empleados.map(e => (<tr key={e.id} style={{ opacity: e.activo ? 1 : 0.5 }}><td>{e.nombre_completo}</td><td>{e.cargo_empresa}</td><td>{e.activo ? '✅' : '🔴'}</td><td><button onClick={() => toggleEstado(e.id, e.activo)} style={{ cursor: 'pointer' }}>Switch</button></td></tr>))}</tbody></table>
    </div>
  );
};

// 2. DETALLE PROYECTO
const DetalleProyecto = ({ proyecto, usuarioId, rol, onBack }) => {
  const [tab, setTab] = useState('DOCS');
  const [docs, setDocs] = useState([]);
  const [file, setFile] = useState(null);
  const [gastos, setGastos] = useState([]);
  const [formGasto, setFormGasto] = useState({ desc: '', prov: '', valor: '' });
  const [ejecutadoAprobado, setEjecutadoAprobado] = useState(0);
  const [equipo, setEquipo] = useState([]);
  const [todosEmpleados, setTodosEmpleados] = useState([]);
  const [nuevoMiembro, setNuevoMiembro] = useState({ id: '', cargo: '' });

  const cargarDocs = async () => { const res = await fetch(`http://localhost:3000/api/proyectos/${proyecto.id}/documentos`); setDocs(await res.json()); };
  const cargarGastos = async () => { const res = await fetch(`http://localhost:3000/api/proyectos/${proyecto.id}/requisiciones`); const data = await res.json(); setGastos(data); setEjecutadoAprobado(data.reduce((acc, item) => (item.estado === 'APROBADO' || item.estado === 'PAGADO') ? acc + parseFloat(item.valor_estimado) : acc, 0)); };
  const cargarEquipo = async () => { const res1 = await fetch(`http://localhost:3000/api/proyectos/${proyecto.id}/personal`); setEquipo(await res1.json()); const res2 = await fetch('http://localhost:3000/api/admin/usuarios'); const all = await res2.json(); setTodosEmpleados(all.filter(u => u.activo)); };

  useEffect(() => { cargarDocs(); cargarGastos(); cargarEquipo(); }, [proyecto]);

  const handleUpload = async (e) => { e.preventDefault(); const fd = new FormData(); fd.append('archivo', archivo); fd.append('tipo', tipoDoc); fd.append('usuario_id', usuarioId); await fetch(`http://localhost:3000/api/proyectos/${proyecto.id}/documentos`, { method: 'POST', body: fd }); setArchivo(null); cargarDocs(); alert('Subido'); };
  const handleCreateGasto = async (e) => { e.preventDefault(); await fetch('http://localhost:3000/api/requisiciones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proyecto_id: proyecto.id, descripcion: formGasto.desc, proveedor: formGasto.prov, valor: formGasto.valor, usuario_id: usuarioId }) }); setFormGasto({ desc: '', prov: '', valor: '' }); cargarGastos(); };
  const cambiarEstadoGasto = async (id, est) => { await fetch(`http://localhost:3000/api/requisiciones/${id}/estado`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado: est, proyecto_id: proyecto.id }) }); cargarGastos(); };
  const asignarPersona = async (e) => { e.preventDefault(); await fetch(`http://localhost:3000/api/proyectos/${proyecto.id}/personal`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario_id: nuevoMiembro.id, cargo_en_proyecto: nuevoMiembro.cargo }) }); setNuevoMiembro({ id: '', cargo: '' }); cargarEquipo(); };
  const eliminarDelEquipo = async (uid) => { if (confirm('¿Quitar del proyecto?')) await fetch(`http://localhost:3000/api/proyectos/${proyecto.id}/personal/${uid}`, { method: 'DELETE' }); cargarEquipo(); };

  const presupuesto = parseFloat(proyecto.presupuesto_inicial);
  const porcentaje = presupuesto > 0 ? (ejecutadoAprobado / presupuesto) * 100 : 0;
  const colorBarra = porcentaje > 90 ? '#dc3545' : porcentaje > 70 ? '#ffc107' : '#28a745';

  return (
    <div style={{ padding: '20px', background: 'white', borderRadius: '8px', border: '1px solid #ddd', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}><button onClick={onBack}>⬅ Volver</button><h2>{proyecto.nombre_proyecto}</h2></div>
      <div style={{ background: '#f8f9fa', padding: '15px', borderRadius: '8px', marginBottom: '20px' }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>Ejecución: {porcentaje.toFixed(1)}%</strong><span>${ejecutadoAprobado.toLocaleString()} / ${presupuesto.toLocaleString()}</span></div><div style={{ width: '100%', height: '20px', background: '#e9ecef', borderRadius: '10px', overflow: 'hidden' }}><div style={{ width: `${Math.min(porcentaje, 100)}%`, height: '100%', background: colorBarra }}></div></div></div>
      <div style={{ display: 'flex', borderBottom: '2px solid #ddd', marginBottom: '20px' }}><button onClick={() => setTab('DOCS')} style={{ padding: '10px' }}>📂 Archivos</button><button onClick={() => setTab('MONEY')} style={{ padding: '10px' }}>💰 Compras</button><button onClick={() => setTab('TEAM')} style={{ padding: '10px' }}>👷 Equipo</button></div>
      {tab === 'DOCS' && <div><form onSubmit={handleUpload}><input type="file" onChange={e => setArchivo(e.target.files[0])} /><button>Subir</button></form><ul>{docs.map(d => <li key={d.id}><a href={`http://localhost:3000/uploads/${d.ruta_archivo}`} target="_blank">{d.nombre_archivo}</a></li>)}</ul></div>}
      {tab === 'MONEY' && <div><form onSubmit={handleCreateGasto}><input placeholder="Item" onChange={e => setFormGasto({ ...formGasto, desc: e.target.value })} /><input placeholder="$" onChange={e => setFormGasto({ ...formGasto, valor: e.target.value })} /><button>Pedir</button></form><table><tbody>{gastos.map(g => <tr key={g.id}><td>{g.descripcion_item}</td><td>${g.valor_estimado}</td><td>{g.estado}</td><td>{(rol === 'GERENTE_GENERAL' || rol === 'DIRECTOR_PROYECTOS') && g.estado === 'PENDIENTE' && <button onClick={() => cambiarEstadoGasto(g.id, 'APROBADO')}>OK</button>}</td></tr>)}</tbody></table></div>}
      {tab === 'TEAM' && <div>{(rol === 'GERENTE_GENERAL' || rol === 'DIRECTOR_PROYECTOS') && <form onSubmit={asignarPersona}><select onChange={e => setNuevoMiembro({ ...nuevoMiembro, id: e.target.value })}><option>Empleado...</option>{todosEmpleados.map(e => <option key={e.id} value={e.id}>{e.nombre_completo}</option>)}</select><input placeholder="Cargo" onChange={e => setNuevoMiembro({ ...nuevoMiembro, cargo: e.target.value })} /><button>Asignar</button></form>}<table><tbody>{equipo.map(m => <tr key={m.id}><td>{m.nombre_completo}</td><td>{m.cargo_en_proyecto}</td><td><button onClick={() => eliminarDelEquipo(m.usuario_id)}>X</button></td></tr>)}</tbody></table></div>}
    </div>
  );
};

// 3. MÓDULO COTIZACIONES (PPT + PDF)
const ModuloCotizaciones = ({ uid, refresh }) => {
  const [list, setList] = useState([]);
  const [f, setF] = useState({
    nombre_cliente:'', nombre_proyecto:'', fecha_actual:'', dias_validez:'15',
    objetivo_principal:'', fase_1_actividad:'', fase_2_actividad:'', fase_3_actividad:'',
    item_1_nombre:'', item_1_detalle:'', item_1_precio:'',
    item_2_nombre:'', item_2_detalle:'', item_2_precio:'',
    item_3_detalle:'', item_3_precio:'', total_cotizacion:'',
    tiempo_total:'', fecha_inicio:'', fecha_entrega:'',
    email_aprobacion:'', telefono_contacto:''
  });

  const load = async () => { const r = await fetch('http://localhost:3000/api/cotizaciones'); setList(await r.json()); };
  useEffect(() => { load(); }, []);

  const crear = async (e) => {
    e.preventDefault();
    const total = (parseFloat(f.item_1_precio)||0) + (parseFloat(f.item_2_precio)||0) + (parseFloat(f.item_3_precio)||0);
    await fetch('http://localhost:3000/api/cotizaciones', { 
      method: 'POST', headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ ...f, total_cotizacion: total, usuario_id: uid }) 
    });
    alert('Cotización Guardada'); load();
  };

  const aprobar = async (id) => { if(confirm('Crear Proyecto?')) { await fetch(`http://localhost:3000/api/cotizaciones/${id}/aprobar`,{method:'POST'}); load(); refresh(); } };

  return (
    <div style={{background:'#f8f9fa', padding:'20px', borderRadius:'10px'}}>
      <h3>📄 Nueva Cotización</h3>
      <form onSubmit={crear} style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px'}}>
        <div style={{gridColumn:'span 2', fontWeight:'bold', marginTop:'10px'}}>1. Datos Generales</div>
        <input placeholder="Nombre Cliente" value={f.nombre_cliente} onChange={e=>setF({...f, nombre_cliente:e.target.value})} required />
        <input placeholder="Nombre Proyecto" value={f.nombre_proyecto} onChange={e=>setF({...f, nombre_proyecto:e.target.value})} required />
        <input type="date" value={f.fecha_actual} onChange={e=>setF({...f, fecha_actual:e.target.value})} required />
        <input placeholder="Días Validez" value={f.dias_validez} onChange={e=>setF({...f, dias_validez:e.target.value})} />

        <div style={{gridColumn:'span 2', fontWeight:'bold', marginTop:'10px'}}>2. Alcance</div>
        <textarea placeholder="Objetivo Principal" style={{gridColumn:'span 2'}} value={f.objetivo_principal} onChange={e=>setF({...f, objetivo_principal:e.target.value})} />
        <textarea placeholder="Fase 1" style={{gridColumn:'span 2'}} value={f.fase_1_actividad} onChange={e=>setF({...f, fase_1_actividad:e.target.value})} />
        <textarea placeholder="Fase 2" style={{gridColumn:'span 2'}} value={f.fase_2_actividad} onChange={e=>setF({...f, fase_2_actividad:e.target.value})} />
        <textarea placeholder="Fase 3" style={{gridColumn:'span 2'}} value={f.fase_3_actividad} onChange={e=>setF({...f, fase_3_actividad:e.target.value})} />

        <div style={{gridColumn:'span 2', fontWeight:'bold', marginTop:'10px'}}>3. Económico</div>
        <input placeholder="Item 1" value={f.item_1_nombre} onChange={e=>setF({...f, item_1_nombre:e.target.value})} />
        <input placeholder="Detalle 1" value={f.item_1_detalle} onChange={e=>setF({...f, item_1_detalle:e.target.value})} />
        <input placeholder="Precio 1" type="number" value={f.item_1_precio} onChange={e=>setF({...f, item_1_precio:e.target.value})} />
        <div></div>
        <input placeholder="Item 2" value={f.item_2_nombre} onChange={e=>setF({...f, item_2_nombre:e.target.value})} />
        <input placeholder="Detalle 2" value={f.item_2_detalle} onChange={e=>setF({...f, item_2_detalle:e.target.value})} />
        <input placeholder="Precio 2" type="number" value={f.item_2_precio} onChange={e=>setF({...f, item_2_precio:e.target.value})} />
        <div></div>
        <input placeholder="Otros Detalle" style={{gridColumn:'span 2'}} value={f.item_3_detalle} onChange={e=>setF({...f, item_3_detalle:e.target.value})} />
        <input placeholder="Otros Precio" type="number" value={f.item_3_precio} onChange={e=>setF({...f, item_3_precio:e.target.value})} />

        <div style={{gridColumn:'span 2', fontWeight:'bold', marginTop:'10px'}}>4. Tiempos y Contacto</div>
        <input placeholder="Tiempo Total" value={f.tiempo_total} onChange={e=>setF({...f, tiempo_total:e.target.value})} />
        <input type="text" onFocus={(e)=>e.target.type='date'} placeholder="Inicio" value={f.fecha_inicio} onChange={e=>setF({...f, fecha_inicio:e.target.value})} />
        <input type="text" onFocus={(e)=>e.target.type='date'} placeholder="Entrega" value={f.fecha_entrega} onChange={e=>setF({...f, fecha_entrega:e.target.value})} />
        <input placeholder="Email" value={f.email_aprobacion} onChange={e=>setF({...f, email_aprobacion:e.target.value})} />
        <input placeholder="Teléfono" value={f.telefono_contacto} onChange={e=>setF({...f, telefono_contacto:e.target.value})} />

        <button type="submit" style={{gridColumn:'span 2', background:'#28a745', color:'white', padding:'10px', border:'none'}}>GUARDAR COTIZACIÓN</button>
      </form>

      <hr />
      <h4>Historial</h4>
      <table width="100%" border="1">
        <thead><tr style={{background:'white'}}><th>Cliente</th><th>Proyecto</th><th>Total</th><th>Acciones</th></tr></thead>
        <tbody>
          {list.map(c => (
            <tr key={c.id}>
              <td>{c.nombre_cliente}</td>
              <td>{c.nombre_proyecto}</td>
              <td>${parseInt(c.total_cotizacion).toLocaleString()}</td>
              <td>
                <a href={`http://localhost:3000/api/cotizaciones/${c.id}/ppt`} target="_blank" style={{marginRight:'10px', textDecoration:'none', fontSize:'14px'}}>📥 PPT</a>
                <a href={`http://localhost:3000/api/cotizaciones/${c.id}/pdf`} target="_blank" style={{marginRight:'10px', textDecoration:'none', fontSize:'14px'}}>📄 PDF</a>
                {c.estado==='BORRADOR' && <button onClick={()=>aprobar(c.id)}>✅ Aprobar</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// 4. COMPRAS (ANALISTA)
const ModuloCompras = () => {
  const [list, setList] = useState([]);
  const load = async () => { const r = await fetch('http://localhost:3000/api/admin/compras-pendientes'); setList(await r.json()); };
  useEffect(() => { load(); }, []);
  const pay = async (id) => { if(confirm('Marcar Pagado?')) { await fetch(`http://localhost:3000/api/requisiciones/${id}/estado`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({estado:'PAGADO', proyecto_id:0}) }); load(); } };
  return (
    <div style={{background:'white', padding:'20px', borderLeft:'5px solid #d63384'}}>
      <h3 style={{color:'#d63384'}}>🛒 Central de Compras</h3>
      <button onClick={load}>Refrescar</button>
      <table width="100%" border="1" style={{marginTop:'10px'}}><thead><tr style={{background:'#f8f9fa'}}><th>Proyecto</th><th>Item</th><th>Valor</th><th>Acción</th></tr></thead><tbody>{list.map(i => (<tr key={i.id}><td>{i.nombre_proyecto}</td><td>{i.descripcion_item}<br/><small>{i.proveedor_sugerido}</small></td><td>${parseFloat(i.valor_estimado).toLocaleString()}</td><td><button onClick={()=>pay(i.id)} style={{background:'#d63384', color:'white'}}>COMPRAR</button></td></tr>))}</tbody></table>
    </div>
  );
};

// 5. RRHH y SIG
const ModuloRRHH = () => {
  const [list, setList] = useState([]); const [users, setUsers] = useState([]); const [f, setF] = useState({ u:'', c:'', d:'' });
  const load = async () => { const r1 = await fetch('http://localhost:3000/api/rrhh/certificaciones'); setList(await r1.json()); const r2 = await fetch('http://localhost:3000/api/admin/usuarios'); setUsers(await r2.json()); };
  useEffect(() => { load(); }, []);
  const save = async (e) => { e.preventDefault(); await fetch('http://localhost:3000/api/rrhh/certificaciones', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({usuario_id:f.u, nombre_curso:f.c, fecha_vencimiento:f.d}) }); load(); };
  return <div style={{background:'white', padding:'20px', borderLeft:'5px solid #6f42c1', marginBottom:'20px'}}><h3>👷 RRHH</h3><form onSubmit={save}><select onChange={e=>setF({...f, u:e.target.value})}><option>Empleado</option>{users.map(u=><option key={u.id} value={u.id}>{u.nombre_completo}</option>)}</select><select onChange={e=>setF({...f, c:e.target.value})}><option>Curso</option><option>Alturas</option></select><input type="date" onChange={e=>setF({...f, d:e.target.value})}/><button>Guardar</button></form><ul>{list.map(c=><li key={c.id}>{c.nombre_completo} - {c.nombre_curso} ({c.estado_calculado})</li>)}</ul></div>;
};

const ModuloSIG = ({ uid, proy }) => {
  const [list, setList] = useState([]); const [f, setF] = useState({ p:'', d:'', s:'LEVE' });
  const load = async () => { const r = await fetch('http://localhost:3000/api/sig/dashboard'); setList(await r.json()); };
  useEffect(() => { load(); }, []);
  const save = async (e) => { e.preventDefault(); await fetch('http://localhost:3000/api/sig/incidentes', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({usuario_id:uid, proyecto_id:f.p, descripcion:f.d, severidad:f.s}) }); load(); };
  return <div style={{background:'white', padding:'20px', borderLeft:'5px solid #dc3545', marginBottom:'20px'}}><h3>⛑️ SIG</h3><form onSubmit={save}><select onChange={e=>setF({...f, p:e.target.value})}><option>Proyecto</option>{proy.map(p=><option key={p.id} value={p.id}>{p.nombre_proyecto}</option>)}</select><input placeholder="Desc" onChange={e=>setF({...f, d:e.target.value})}/><button>Reportar</button></form><ul>{list.map(i=><li key={i.id}>{i.descripcion} ({i.severidad})</li>)}</ul></div>;
};

// APP PRINCIPAL
function App() {
  const [user, setUser] = useState(null);
  const [creds, setCreds] = useState({ email:'', password:'' });
  const [proy, setProy] = useState([]);
  const [sel, setSel] = useState(null);
  const [tab, setTab] = useState('PROYECTOS');

  const login = async (e) => { e.preventDefault(); try { const r = await fetch('http://localhost:3000/api/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(creds) }); const d = await r.json(); if(r.ok){ setUser(d.usuario); loadP(); } else alert(d.error); } catch { alert('Error'); } };
  const loadP = async () => { const r = await fetch('http://localhost:3000/api/proyectos'); setProy(await r.json()); };

  if(!user) return <div style={{display:'flex', justifyContent:'center', marginTop:'50px'}}><form onSubmit={login} style={{padding:'40px', border:'1px solid #ccc'}}><h2 style={{textAlign:'center'}}>ERP Acceso</h2><input placeholder="Email" onChange={e=>setCreds({...creds, email:e.target.value})} style={{display:'block', width:'100%', marginBottom:'10px'}} /><input type="password" placeholder="Pass" onChange={e=>setCreds({...creds, password:e.target.value})} style={{display:'block', width:'100%', marginBottom:'10px'}} /><button style={{width:'100%'}}>Entrar</button></form></div>;
  if(sel) return <div style={{padding:'20px'}}><DetalleProyecto proyecto={sel} usuarioId={user.id} rol={user.rol} onBack={()=>{setSel(null); loadP();}} /></div>;

  const totalP = proy.reduce((a,b)=>a+parseFloat(b.presupuesto_inicial||0),0);
  const totalE = proy.reduce((a,b)=>a+parseFloat(b.costo_ejecutado||0),0);

  return (
    <div style={{padding:'20px', maxWidth:'1200px', margin:'0 auto', fontFamily:'Arial'}}>
      <div style={{display:'flex', justifyContent:'space-between', marginBottom:'20px'}}><h1>🏗️ ERP Dashboard</h1><button onClick={()=>setUser(null)} style={{background:'#dc3545', color:'white', border:'none', padding:'5px 10px'}}>Salir ({user.nombre})</button></div>
      
      {user.rol==='GERENTE_GENERAL' && <div style={{display:'flex', gap:'20px', marginBottom:'30px'}}><div style={{flex:1, background:'white', padding:'15px', borderLeft:'5px solid #007bff'}}>Proyectos: {proy.length}</div><div style={{flex:1, background:'white', padding:'15px', borderLeft:'5px solid #28a745'}}>Presupuesto: ${totalP.toLocaleString()}</div><div style={{flex:1, background:'white', padding:'15px', borderLeft:'5px solid #ffc107'}}>Ejecutado: ${totalE.toLocaleString()}</div></div>}

      {user.rol==='GERENTE_GENERAL' && <div style={{display:'flex', borderBottom:'2px solid #ddd', marginBottom:'20px'}}>
        <button onClick={()=>setTab('PROYECTOS')} style={{padding:'10px', background:tab==='PROYECTOS'?'#eee':'white', border:'none', cursor:'pointer'}}>📂 Proyectos</button>
        <button onClick={()=>setTab('PERSONAL')} style={{padding:'10px', background:tab==='PERSONAL'?'#eee':'white', border:'none', cursor:'pointer'}}>👥 Personal</button>
        <button onClick={()=>setTab('COMERCIAL')} style={{padding:'10px', background:tab==='COMERCIAL'?'#eee':'white', border:'none', cursor:'pointer'}}>💰 Comercial</button>
        <button onClick={()=>setTab('COMPRAS')} style={{padding:'10px', background:tab==='COMPRAS'?'#eee':'white', border:'none', cursor:'pointer'}}>🛒 Compras</button>
        <button onClick={()=>setTab('SIG')} style={{padding:'10px', background:tab==='SIG'?'#eee':'white', border:'none', cursor:'pointer'}}>⛑️ SIG</button>
      </div>}

      {(user.rol!=='GERENTE_GENERAL' || tab==='PROYECTOS') && <div style={{background:'white', padding:'20px', borderRadius:'10px', border:'1px solid #ddd'}}><h2>🚜 Proyectos</h2><table width="100%" border="1"><thead><tr><th>Proyecto</th><th>Cliente</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{proy.map(p=><tr key={p.id}><td>{p.nombre_proyecto}</td><td>{p.cliente}</td><td>{p.estado}</td><td><button onClick={()=>setSel(p)}>Abrir</button></td></tr>)}</tbody></table></div>}
      {(tab==='PERSONAL' || user.rol==='TALENTO_HUMANO') && <>{user.rol==='GERENTE_GENERAL'&&<PanelGerenciaPersonal/>}<ModuloRRHH/></>}
      {(tab==='COMERCIAL' || user.rol==='DIRECTOR_PROYECTOS') && <ModuloCotizaciones uid={user.id} refresh={loadP} />}
      {(tab==='COMPRAS' || user.rol==='ANALISTA_COMPRAS') && <ModuloCompras />}
      {(tab==='SIG' || user.rol==='LIDER_SIG') && <ModuloSIG uid={user.id} proy={proy} />}
    </div>
  );
}

export default App;