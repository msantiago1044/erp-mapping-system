const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const PDFDocument = require('pdfkit');
const PptxGenJS = require("pptxgenjs");
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const port = 3000;
const SECRET_KEY = 'mi_secreto_super_seguro';

// MIDDLEWARES
app.use(cors());
app.use(express.json());

// STORAGE Y ASSETS
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
// Asegurar carpeta assets
const assetsPath = path.join(__dirname, 'assets');
if (!fs.existsSync(assetsPath)) {
    console.log("⚠️ Creando carpeta 'assets'...");
    fs.mkdirSync('assets'); 
} else {
    console.log("✅ Carpeta assets lista en:", assetsPath);
}

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

// BASE DE DATOS
const pool = new Pool({
  user: 'admin_erp',
  host: 'localhost',
  database: 'mapping_ingenieria_db',
  password: 'passwordSeguro123',
  port: 5432, 
});

// ==========================================
// 1. AUTENTICACIÓN
// ==========================================
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM usuarios WHERE email = $1', [email]);
    if (result.rows.length === 0) return res.status(401).json({ error: 'Usuario no encontrado' });
    const usuario = result.rows[0];
    if (usuario.activo === false) return res.status(403).json({ error: 'Usuario DESACTIVADO' });
    if (password !== usuario.password_hash) return res.status(401).json({ error: 'Contraseña incorrecta' });
    const token = jwt.sign({ id: usuario.id, rol: usuario.rol }, SECRET_KEY, { expiresIn: '12h' });
    res.json({ token, usuario: { id: usuario.id, nombre: usuario.nombre_completo, rol: usuario.rol } });
  } catch (err) { res.status(500).send('Error servidor'); }
});

app.get('/api/admin/usuarios', async (req, res) => {
  const result = await pool.query("SELECT id, nombre_completo, email, rol, cargo_empresa, activo FROM usuarios ORDER BY id DESC");
  res.json(result.rows);
});

app.post('/api/admin/usuarios', async (req, res) => {
  const { nombre, email, password, rol, cargo } = req.body;
  await pool.query("INSERT INTO usuarios (nombre_completo, email, password_hash, rol, cargo_empresa, activo) VALUES ($1, $2, $3, $4, $5, true)", [nombre, email, password, rol, cargo]);
  res.json({message:'Creado'});
});

app.put('/api/admin/usuarios/:id/estado', async (req, res) => {
  await pool.query('UPDATE usuarios SET activo = $1 WHERE id = $2', [req.body.activo, req.params.id]);
  res.json({ message: 'Estado actualizado' });
});

// ==========================================
// 2. PROYECTOS
// ==========================================
app.get('/api/proyectos', async (req, res) => {
  const result = await pool.query('SELECT * FROM proyectos ORDER BY id DESC');
  res.json(result.rows);
});

app.post('/api/proyectos/:id/personal', async (req, res) => {
  const { usuario_id, cargo_en_proyecto } = req.body;
  await pool.query("INSERT INTO asignaciones_proyecto (proyecto_id, usuario_id, cargo_en_proyecto) VALUES ($1, $2, $3) ON CONFLICT (proyecto_id, usuario_id) DO UPDATE SET activo = true", [req.params.id, usuario_id, cargo_en_proyecto]);
  res.json({ message: 'Asignado' });
});

app.delete('/api/proyectos/:pid/personal/:uid', async (req, res) => {
  await pool.query("DELETE FROM asignaciones_proyecto WHERE proyecto_id = $1 AND usuario_id = $2", [req.params.pid, req.params.uid]);
  res.json({ message: 'Removido' });
});

app.get('/api/proyectos/:id/personal', async (req, res) => {
  const result = await pool.query("SELECT a.*, u.nombre_completo, u.email, u.cargo_empresa FROM asignaciones_proyecto a JOIN usuarios u ON a.usuario_id = u.id WHERE a.proyecto_id = $1 AND a.activo = true", [req.params.id]);
  res.json(result.rows);
});

app.post('/api/proyectos/:id/documentos', upload.single('archivo'), async (req, res) => {
  const { tipo, usuario_id } = req.body;
  await pool.query("INSERT INTO documentos_proyecto (proyecto_id, nombre_archivo, ruta_archivo, tipo, subido_por) VALUES ($1, $2, $3, $4, $5)", [req.params.id, req.file.originalname, req.file.filename, tipo, usuario_id]);
  res.json({message: 'Subido'});
});

app.get('/api/proyectos/:id/documentos', async (req, res) => {
  const result = await pool.query("SELECT * FROM documentos_proyecto WHERE proyecto_id = $1 ORDER BY id DESC", [req.params.id]);
  res.json(result.rows);
});

// ==========================================
// 3. MÓDULO COMERCIAL (PPTX MEJORADO + PDF)
// ==========================================

app.post('/api/cotizaciones', async (req, res) => {
  const d = req.body;
  const fechaActual = d.fecha_actual || new Date();
  const fechaInicio = d.fecha_inicio || null;
  const fechaEntrega = d.fecha_entrega || null;

  try {
    const result = await pool.query(
      `INSERT INTO cotizaciones (
        usuario_id, nombre_cliente, nombre_proyecto, fecha_actual, dias_validez,
        objetivo_principal, fase_1_actividad, fase_2_actividad, fase_3_actividad,
        item_1_nombre, item_1_detalle, item_1_precio,
        item_2_nombre, item_2_detalle, item_2_precio,
        item_3_detalle, item_3_precio, total_cotizacion,
        tiempo_total, fecha_inicio, fecha_entrega,
        email_aprobacion, telefono_contacto
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23) RETURNING *`,
      [
        d.usuario_id, d.nombre_cliente, d.nombre_proyecto, fechaActual, d.dias_validez,
        d.objetivo_principal, d.fase_1_actividad, d.fase_2_actividad, d.fase_3_actividad,
        d.item_1_nombre, d.item_1_detalle, d.item_1_precio || 0,
        d.item_2_nombre, d.item_2_detalle, d.item_2_precio || 0,
        d.item_3_detalle, d.item_3_precio || 0, d.total_cotizacion || 0,
        d.tiempo_total, fechaInicio, fechaEntrega,
        d.email_aprobacion, d.telefono_contacto
      ]
    );
    res.json(result.rows[0]);
  } catch (err) { console.error(err); res.status(500).json({ error: 'Error guardando cotización' }); }
});

app.get('/api/cotizaciones', async (req, res) => {
  const result = await pool.query('SELECT * FROM cotizaciones ORDER BY id DESC');
  res.json(result.rows);
});

// A. RUTA PPT (CON BASE64 PARA ASEGURAR IMAGEN)
app.get('/api/cotizaciones/:id/ppt', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM cotizaciones WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).send('No encontrada');
    const c = result.rows[0];

    const filename = `COT-M${c.id.toString().padStart(3, '0')}.pptx`;
    let pres = new PptxGenJS();
    pres.layout = 'LAYOUT_16x9';

    // Función Helper (Versión Base64 para máxima compatibilidad)
    const getBg = (imgName) => {
        const imgPath = path.join(__dirname, 'assets', imgName);
        console.log(`🔎 PPT: Buscando ${imgPath}`);
        if (fs.existsSync(imgPath)) {
            // Leemos el archivo y lo convertimos a string Base64
            const bitmap = fs.readFileSync(imgPath);
            const base64 = Buffer.from(bitmap).toString('base64');
            // Retornamos el formato que entiende pptxgenjs para data
            return { data: `image/jpeg;base64,${base64}` };
        }
        console.log(`❌ PPT: No encontrada ${imgName}`);
        return { color: "F1F1F1" }; // Fallback gris
    };

    // Slide 1
    let s1 = pres.addSlide();
    s1.background = getBg('fondo1.png'); // Fondo Base64
    s1.addText(`Propuesta: ${c.nombre_proyecto}`, { x:0.5, y:2, fontSize:32, bold:true, color:'003366' });
    s1.addText(`Cliente: ${c.nombre_cliente}`, { x:0.5, y:3.5, fontSize:20 });
    
    // Slide 2
    let s2 = pres.addSlide();
    s2.background = getBg('fondo2.png');
    s2.addText("Alcance y Objetivos", { x:0.5, y:0.5, fontSize:24, bold:true, color:'003366' });
    s2.addText(c.objetivo_principal, { x:0.5, y:1.5, w:'90%' });
    s2.addText([{text:`Fase 1: ${c.fase_1_actividad}`},{text:`Fase 2: ${c.fase_2_actividad}`},{text:`Fase 3: ${c.fase_3_actividad}`}], { x:0.5, y:3, bullet:true });

    // Slide 3
    let s3 = pres.addSlide();
    s3.background = getBg('fondo3.png');
    s3.addText("Propuesta Económica", { x:0.5, y:0.5, fontSize:24, bold:true, color:'003366' });
    let rows = [[{text:"Item", options:{bold:true, fill:"003366", color:"FFFFFF"}}, {text:"Valor", options:{bold:true, fill:"003366", color:"FFFFFF"}}]];
    if(c.item_1_nombre) rows.push([c.item_1_nombre, `$${parseInt(c.item_1_precio).toLocaleString()}`]);
    if(c.item_2_nombre) rows.push([c.item_2_nombre, `$${parseInt(c.item_2_precio).toLocaleString()}`]);
    if(c.item_3_detalle) rows.push(["Otros", `$${parseInt(c.item_3_precio).toLocaleString()}`]);
    rows.push([{text:"TOTAL", options:{bold:true}}, {text:`$${parseInt(c.total_cotizacion).toLocaleString()}`, options:{bold:true}}]);
    s3.addTable(rows, { x:1, y:1.5, w:8 });

    // Slide 4
    let s4 = pres.addSlide();
    s4.background = getBg('fondo4.png');
    s4.addText("Tiempos y Contacto", { x:0.5, y:0.5, fontSize:24, bold:true, color:'003366' });
    s4.addText(`Tiempo Total: ${c.tiempo_total}`, { x:0.5, y:1.5 });
    s4.addText(`Aprobación: ${c.email_aprobacion}`, { x:0.5, y:3 });

    const buffer = await pres.write("nodebuffer");
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    res.send(buffer);
  } catch (err) { 
    console.error(err);
    res.status(500).send('Error PPT'); 
  }
});

// B. RUTA PDF (CON FONDOS DE IMAGEN)
app.get('/api/cotizaciones/:id/pdf', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM cotizaciones WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).send('No encontrada');
    const c = result.rows[0];

    const doc = new PDFDocument({ layout: 'landscape', size: 'A4', margin: 0 }); 
    const filename = `COT-M${c.id.toString().padStart(3, '0')}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    doc.pipe(res);

    // Helper Fondo (PDF usa path local, no base64)
    const ponerFondo = (nombreImagen) => {
      const rutaImagen = path.join(__dirname, 'assets', nombreImagen);
      console.log(`🔎 PDF: Buscando ${rutaImagen}`);
      if (fs.existsSync(rutaImagen)) {
        doc.image(rutaImagen, 0, 0, { width: 841.89, height: 595.28 });
      } else {
        doc.rect(0, 0, 841.89, 595.28).fill('#F1F1F1');
      }
    };

    // Página 1
    ponerFondo('fondo1.png'); 
    doc.fontSize(36).fillColor('#003366').text(`Propuesta: ${c.nombre_proyecto}`, 50, 200, { width: 740, align: 'center' });
    doc.fontSize(24).fillColor('#666666').text(`Cliente: ${c.nombre_cliente}`, 50, 300, { width: 740, align: 'center' });
    doc.fontSize(14).fillColor('black').text(`Fecha: ${new Date(c.fecha_actual).toLocaleDateString()}`, 50, 500, { width: 740, align: 'center' });

    // Página 2
    doc.addPage({ layout: 'landscape', margin: 0 });
    ponerFondo('fondo2.png');
    doc.fontSize(24).fillColor('#003366').text("Alcance y Objetivos", 50, 50);
    doc.moveDown(2);
    doc.fontSize(16).fillColor('black').text(c.objetivo_principal, 50, doc.y, { width: 700, align: 'justify' });
    doc.moveDown(2);
    doc.text('• Fase 1: ' + c.fase_1_actividad);
    doc.moveDown();
    doc.text('• Fase 2: ' + c.fase_2_actividad);
    doc.moveDown();
    doc.text('• Fase 3: ' + c.fase_3_actividad);

    // Página 3
    doc.addPage({ layout: 'landscape', margin: 0 });
    ponerFondo('fondo3.png');
    doc.fontSize(24).fillColor('#003366').text("Propuesta Económica", 50, 50);
    let y = 150;
    doc.rect(50, y, 740, 30).fill('#003366');
    doc.fillColor('white').fontSize(14).text("ITEM", 60, y+10);
    doc.text("VALOR", 700, y+10);
    y += 40;
    doc.fillColor('black');
    const drawRow = (name, price, bold = false) => {
        if(!name) return;
        if(bold) doc.font('Helvetica-Bold'); else doc.font('Helvetica');
        doc.text(name, 60, y, {width: 500});
        doc.text(price, 650, y, {width: 140, align: 'right'});
        y += 30;
    };
    drawRow(c.item_1_nombre, `$${parseInt(c.item_1_precio).toLocaleString()}`);
    drawRow(c.item_2_nombre, `$${parseInt(c.item_2_precio).toLocaleString()}`);
    drawRow("Otros / Soporte", `$${parseInt(c.item_3_precio).toLocaleString()}`);
    y += 20;
    doc.rect(50, y-10, 740, 2).fill('#003366');
    drawRow("TOTAL NETO", `$${parseInt(c.total_cotizacion).toLocaleString()}`, true);

    // Página 4
    doc.addPage({ layout: 'landscape', margin: 0 });
    ponerFondo('fondo4.png');
    doc.fontSize(24).fillColor('#003366').text("Tiempos y Contacto", 50, 50);
    doc.moveDown(4);
    doc.fillColor('black').fontSize(18).text(`Tiempo Total Estimado: ${c.tiempo_total}`, 50, doc.y);
    doc.moveDown();
    if(c.fecha_inicio) doc.text(`Inicio Sugerido: ${new Date(c.fecha_inicio).toLocaleDateString()}`);
    doc.moveDown(4);
    doc.fontSize(16).text(`Aprobación a: ${c.email_aprobacion}`);
    doc.text(`Teléfono: ${c.telefono_contacto}`);

    doc.end();
  } catch (err) { console.error(err); res.status(500).send('Error PDF'); }
});

// 4. FINANCIERO
app.post('/api/requisiciones', async (req, res) => {
  const { proyecto_id, descripcion, proveedor, valor, usuario_id } = req.body;
  await pool.query("INSERT INTO requisiciones (proyecto_id, descripcion_item, proveedor_sugerido, valor_estimado, solicitado_por, estado) VALUES ($1, $2, $3, $4, $5, 'PENDIENTE')", [proyecto_id, descripcion, proveedor, valor, usuario_id]);
  res.json({message:'ok'});
});

app.get('/api/proyectos/:id/requisiciones', async (req, res) => {
  const result = await pool.query("SELECT r.*, u.nombre_completo as solicitante FROM requisiciones r JOIN usuarios u ON r.solicitado_por = u.id WHERE proyecto_id = $1 ORDER BY id DESC", [req.params.id]);
  res.json(result.rows);
});

app.get('/api/admin/compras-pendientes', async (req, res) => {
  const result = await pool.query("SELECT r.*, p.nombre_proyecto, u.nombre_completo as solicitante FROM requisiciones r JOIN proyectos p ON r.proyecto_id = p.id JOIN usuarios u ON r.solicitado_por = u.id WHERE r.estado = 'APROBADO' ORDER BY r.id ASC");
  res.json(result.rows);
});

app.patch('/api/requisiciones/:id/estado', async (req, res) => {
  const { estado, proyecto_id } = req.body;
  await pool.query('UPDATE requisiciones SET estado = $1 WHERE id = $2', [estado, req.params.id]);
  if(proyecto_id && proyecto_id !== 0) {
    await pool.query("UPDATE proyectos SET costo_ejecutado = (SELECT COALESCE(SUM(valor_estimado), 0) FROM requisiciones WHERE proyecto_id = $1 AND (estado = 'APROBADO' OR estado = 'PAGADO')) WHERE id = $1", [proyecto_id]);
  }
  res.json({ message: 'Estado actualizado' });
});

app.post('/api/cotizaciones/:id/aprobar', async (req, res) => {
  try {
    const cotResult = await pool.query('SELECT * FROM cotizaciones WHERE id = $1', [req.params.id]);
    const cot = cotResult.rows[0];
    await pool.query("INSERT INTO proyectos (nombre_proyecto, cliente, tipo_servicio, presupuesto_inicial, estado) VALUES ($1, $2, 'PENDIENTE', $3, 'ADJUDICADO')", [`PROYECTO: ${cot.nombre_proyecto}`, cot.nombre_cliente, cot.total_cotizacion]);
    await pool.query("UPDATE cotizaciones SET estado = 'APROBADA' WHERE id = $1", [req.params.id]);
    res.json({ message: 'Proyecto creado' });
  } catch (err) { res.status(500).send('Error aprobando'); }
});

// 5 y 6 RRHH y SIG
app.get('/api/rrhh/certificaciones', async (req, res) => {
  const result = await pool.query("SELECT c.*, u.nombre_completo, CASE WHEN c.fecha_vencimiento < CURRENT_DATE THEN 'VENCIDO' ELSE 'VIGENTE' END as estado_calculado FROM certificaciones c JOIN usuarios u ON c.usuario_id = u.id");
  res.json(result.rows);
});
app.post('/api/rrhh/certificaciones', async (req, res) => {
  await pool.query("INSERT INTO certificaciones (usuario_id, nombre_curso, fecha_vencimiento) VALUES ($1, $2, $3)", [req.body.usuario_id, req.body.nombre_curso, req.body.fecha_vencimiento]);
  res.json({message:'ok'});
});
app.post('/api/sig/incidentes', async (req, res) => {
  await pool.query("INSERT INTO incidentes_ssta (proyecto_id, fecha_incidente, descripcion, severidad, reportado_por) VALUES ($1, NOW(), $2, $3, $4)", [req.body.proyecto_id, req.body.descripcion, req.body.severidad, req.body.usuario_id]);
  res.json({message:'ok'});
});
app.get('/api/sig/dashboard', async (req, res) => {
  const result = await pool.query("SELECT i.*, p.nombre_proyecto FROM incidentes_ssta i JOIN proyectos p ON i.proyecto_id = p.id ORDER BY i.fecha_incidente DESC");
  res.json(result.rows);
});

app.listen(port, () => { console.log(`✅ Backend ERP corriendo en puerto ${port}`); });