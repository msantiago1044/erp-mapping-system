-- 1. Crear ENUM para Estados del Proyecto (El flujo que definimos)
CREATE TYPE estado_proyecto AS ENUM (
    'PROSPECTO', 
    'ADJUDICADO', 
    'PLANIFICADO', 
    'EN_EJECUCION', 
    'EN_VERIFICACION', 
    'ENTREGADO', 
    'LIQUIDADO'
);

-- 2. Crear ENUM para Roles de Usuario (Incluyendo Gerencia)
CREATE TYPE rol_usuario AS ENUM (
    'GERENTE_GENERAL',      -- Visión total + Aprobaciones críticas
    'DIRECTOR_PROYECTOS',   -- Gestión operativa + Aprobación PIG
    'RESIDENTE_OBRA',       -- Carga de reportes
    'ANALISTA_COMPRAS',     -- Gestión de proveedores
    'TALENTO_HUMANO',       -- Gestión de personal
    'LIDER_SIG'             -- Auditoría y Calidad
);

-- 3. Tabla de Usuarios
CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nombre_completo VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol rol_usuario NOT NULL,
    activo BOOLEAN DEFAULT TRUE,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tabla de Proyectos (Módulo Gerencial y Operativo)
CREATE TABLE proyectos (
    id SERIAL PRIMARY KEY,
    codigo_interno VARCHAR(20) UNIQUE, -- Ej: ING-2023-001
    nombre_proyecto VARCHAR(200) NOT NULL,
    cliente VARCHAR(150),
    tipo_servicio VARCHAR(50), -- 'MAPPING' o 'INGENIERIA'
    presupuesto_inicial DECIMAL(15,2),
    costo_ejecutado DECIMAL(15,2) DEFAULT 0,
    estado estado_proyecto DEFAULT 'PROSPECTO',
    fecha_inicio DATE,
    fecha_fin_estimada DATE,
    responsable_id INT REFERENCES usuarios(id),
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insertar un usuario Gerente por defecto para pruebas
INSERT INTO usuarios (nombre_completo, email, password_hash, rol) 
VALUES ('Gerente General', 'gerencia@mapping.com', 'hash_secreto', 'GERENTE_GENERAL');