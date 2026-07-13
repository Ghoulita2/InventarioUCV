const { createClient } = require('@supabase/supabase-js');
const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// 1. Configurar variables de entorno y Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY; // Se recomienda el service_role key para saltar políticas RLS si existen

if (!supabaseUrl || !supabaseKey) {
  console.error("ERROR: Debes configurar SUPABASE_URL y SUPABASE_KEY en un archivo .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const excelPath = path.join(__dirname, 'inventario veterinaria .xlsx');
const txtPath = path.join(__dirname, 'Egresos no registrados.txt');

// Diccionario de categorías sugeridas para nuevos productos
const defaultCategories = {
  'gasa': 'Caja de trabajo (insumos)',
  'guante': 'Caja de trabajo (insumos)',
  'esponja': 'Vías y suturas',
  'jelco': 'Vías y suturas',
  'artrin': 'Analgésico y antiinflamatorio',
  'postbiotics': 'Antidiarreico',
  'desparasitante': 'Desparasitante',
  'algodon': 'Caja de trabajo (insumos)',
  'metadol': 'Analgésico y antiinflamatorio'
};

// Mapeo explícito y de alta confianza para los egresos del archivo de texto
const explicitMappings = {
  // Egresos del archivo -> Nombre exacto en Excel / Opciones de creación
  'gasas': { action: 'create', name: 'Gasa (sobre)', category: 'Caja de trabajo (insumos)', units_per_box: 1 },
  'guantes': { action: 'match', target: 'Guantes', unit_type: 'unidad' }, // Restar por unidad de la caja de 100 (se asume 100 unidades por defecto)
  'jeringas 3cc': { action: 'match', target: 'Jeringa 3ml', unit_type: 'unidad' },
  'jeringas 5cc': { action: 'match', target: 'Jeringa 5ml', unit_type: 'unidad' },
  'jeringas 10cc': { action: 'match', target: 'Jeringa 10ml', unit_type: 'unidad' }, // Mapea a la caja o unidades
  'gerdex': { action: 'match', target: 'Gerdex spray', unit_type: 'caja' },
  'agua oxigenada 1l': { action: 'match', target: 'Agua oxigenada', unit_type: 'caja' },
  'alcohol 1l': { action: 'match', target: 'Alcohol', unit_type: 'caja' },
  'bucomorgyl': { action: 'match', target: 'Bucomorgyl (enrofloxicina con metronidazol)', unit_type: 'caja' },
  'metro drpet': { action: 'match', target: 'Metro Dr.Pet (metronidazol bentonato)', unit_type: 'caja' },
  'doloxicam': { action: 'match', target: 'Doloxicam', unit_type: 'caja' },
  'metadol': { action: 'create', name: 'Metadol', category: 'Analgésico y antiinflamatorio', units_per_box: 1 },
  'dipirovet': { action: 'match', target: 'Dipirona', unit_type: 'caja' }, // Se asume suspensión o ampolla
  'obturadores': { action: 'match', target: 'Obturador', unit_type: 'unidad' }, // Restar unidades
  'bactrovet dualtap oro': { action: 'match', target: 'Bactrovet oro - Antimiasico', unit_type: 'caja' },
  'vitamina k 10mg': { action: 'match', target: 'Vitamina K', unit_type: 'caja' },
  'ringer lactato': { action: 'match', target: 'Ringer', unit_type: 'caja' },
  'antidiarreico vetworthy': { action: 'match', target: 'Anti diarrea vet worthy', unit_type: 'caja' },
  'colirio tobrapet (tobramicina y dexametasona)': { action: 'match', target: 'Tobrapet', unit_type: 'caja' },
  'loratadina jarabe 60ml': { action: 'match', target: 'Loratadina', unit_type: 'caja' },
  'esponjas quirurgicas': { action: 'create', name: 'Esponjas quirúrgicas', category: 'Vías y suturas', units_per_box: 1 },
  'jelco amarillo (24)': { action: 'create', name: 'Jelco amarillo (24)', category: 'Vías y suturas', units_per_box: 1 },
  'jelco azul (22)': { action: 'match', target: 'Catéter 22g', unit_type: 'unidad' }, // Jelco 22g es equivalente a Catéter 22g
  'caja de suturas absorbibles': { action: 'match', target: 'Suturas ácido poliglicólico', unit_type: 'caja' },
  'micropore': { action: 'match', target: 'Rollos de adhesivo', unit_type: 'unidad' },
  'blister prednisona 5mg': { action: 'match', target: 'Prednisona', unit_type: 'unidad' }, // Blister
  'blister prednisona 50mg': { action: 'match', target: 'Prednisona', unit_type: 'unidad' }, // Blister/Caja
  'pastillas de artrin': { action: 'create', name: 'Artrin (pastilla)', category: 'Analgésico y antiinflamatorio', units_per_box: 1 },
  'ampollas dexametasona': { action: 'match', target: 'Dexametasona', unit_type: 'unidad' }, // Ampolla
  'postbiotics (brit probioticos)': { action: 'create', name: 'Postbiotics (brit probioticos)', category: 'Antidiarreico', units_per_box: 1 },
  'microgoteros': { action: 'match', target: 'Microgotero', unit_type: 'unidad' },
  'macrogoteros': { action: 'match', target: 'Macrogotero', unit_type: 'unidad' },
  'metoclopramida 10cc': { action: 'match', target: 'Metoclopramida', unit_type: 'caja' },
  'chemovet': { action: 'match', target: 'Chemovet (perro)', unit_type: 'caja' },
  'moxiclav': { action: 'match', target: 'Moxiclav (amoxicilina)', unit_type: 'caja' },
  'convican': { action: 'match', target: 'Covan', unit_type: 'caja' },
  'jeringas 3ml': { action: 'match', target: 'Jeringa 3ml', unit_type: 'unidad' },
  'protector hepatico': { action: 'match', target: 'Suplemento hepático', unit_type: 'caja' },
  'desparasitante liquido': { action: 'create', name: 'Desparasitante líquido', category: 'Desparasitante', units_per_box: 1 },
  'yodo': { action: 'match', target: 'Yodo', unit_type: 'caja' },
  'algodon hidrofilo': { action: 'create', name: 'Algodón hidrófilo', category: 'Caja de trabajo (insumos)', units_per_box: 1 },
  'guantes quirurgicos': { action: 'match', target: 'Guantes', unit_type: 'unidad' },
  'alcohol': { action: 'match', target: 'Alcohol', unit_type: 'caja' }
};

// Función auxiliar para normalizar cadenas
function normalizeStr(str) {
  return String(str || '')
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Eliminar acentos
    .replace(/[^a-z0-9]/g, ' ') // Dejar solo letras y números
    .replace(/\s+/g, ' ')
    .trim();
}

async function run() {
  console.log("Iniciando migración de datos a Supabase...");

  // --- PASO 1: LEER EL ARCHIVO EXCEL ---
  if (!fs.existsSync(excelPath)) {
    console.error(`ERROR: No se encontró el archivo Excel en: ${excelPath}`);
    process.exit(1);
  }

  const workbook = xlsx.readFile(excelPath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rawRows = xlsx.utils.sheet_to_json(sheet, { header: 1 });

  if (rawRows.length < 2) {
    console.error("ERROR: El archivo Excel está vacío o no contiene datos.");
    process.exit(1);
  }

  const headers = rawRows[0];
  console.log("Cabeceras encontradas en Excel:", headers);

  let nameIdx = -1;
  let descIdx = -1;
  let catIdx = -1;
  let qtyIdx = -1;

  for (let i = 0; i < headers.length; i++) {
    const h = normalizeStr(headers[i]);
    if (h.includes("art") || h.includes("item") || h.includes("product")) nameIdx = i;
    else if (h.includes("desc")) descIdx = i;
    else if (h.includes("cat")) catIdx = i;
    else if (h.includes("cant") || h.includes("stock")) qtyIdx = i;
  }

  if (nameIdx === -1) {
    console.error("ERROR: No se pudo identificar la columna de Artículos/Productos.");
    process.exit(1);
  }

  const excelProducts = [];
  for (let r = 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!row || row.length === 0) continue;

    const name = String(row[nameIdx] || '').trim();
    if (!name) continue;

    const desc = descIdx !== -1 ? String(row[descIdx] || '').trim() : '';
    const category = catIdx !== -1 ? String(row[catIdx] || '').trim() : '';
    const qty = qtyIdx !== -1 ? Number(row[qtyIdx] || 0) : 0;

    // Determinar unidades por caja inteligente
    let units_per_box = 1;
    const descLower = desc.toLowerCase();
    const nameLower = name.toLowerCase();

    if (descLower.includes("caja 100") || nameLower.includes("caja 100")) {
      units_per_box = 100;
    } else if (descLower.includes("caja 50") || nameLower.includes("caja 50")) {
      units_per_box = 50;
    } else if (descLower.includes("paquete 25") || descLower.includes("caja 25")) {
      units_per_box = 25;
    } else if (descLower.includes("caja 10") || nameLower.includes("caja 10")) {
      units_per_box = 10;
    } else if (nameLower.includes("jeringa") || nameLower.includes("guante") || nameLower.includes("cateter") || nameLower.includes("jelco") || nameLower.includes("aguja")) {
      if (descLower.includes("caja") || nameLower.includes("caja")) {
        units_per_box = 100; // Asunción estándar para insumos médicos
      }
    }

    excelProducts.push({
      name: name,
      description: desc || null,
      category: category || "Sin Categoría",
      units_per_box: units_per_box,
      initial_stock: qty,
      current_stock: qty // Se inicializa igual, luego las transacciones lo modificarán
    });
  }

  console.log(`Leídos ${excelProducts.length} productos válidos del archivo Excel.`);

  // --- PASO 2: PROCESAR EL ARCHIVO DE TEXTO (EGRESOS) ---
  if (!fs.existsSync(txtPath)) {
    console.error(`ERROR: No se encontró el archivo de egresos en: ${txtPath}`);
    process.exit(1);
  }

  const txtContent = fs.readFileSync(txtPath, 'utf8');
  const txtLines = txtContent.split(/\r?\n/);
  const rawEgresos = [];

  let currentBatch = 1;
  let parsedCount = 0;

  for (let line of txtLines) {
    line = line.trim();
    if (!line) continue;

    // Detectar batches si cambian las secciones
    if (line.toLowerCase().includes("donacion") || line.toLowerCase().includes("egreso")) {
      if (rawEgresos.length > 0 && rawEgresos[rawEgresos.length - 1].batch === currentBatch) {
        currentBatch++;
      }
      continue;
    }

    // Buscar cantidad y nombre: ej. "20 gasas" o "1 colirio tobrapet (tobramicina...)"
    const match = line.match(/^(\d+)\s+(.+)$/);
    if (match) {
      const qty = parseInt(match[1], 10);
      const name = match[2].trim();
      rawEgresos.push({
        rawLine: line,
        qty: qty,
        name: name,
        batch: currentBatch
      });
      parsedCount++;
    } else {
      console.log(`Línea del TXT saltada (no cumple formato): "${line}"`);
    }
  }

  console.log(`Leídos ${parsedCount} movimientos de egreso del archivo de texto.`);

  // --- PASO 3: LIMPIAR SUPABASE E INSERTAR PRODUCTOS DEL EXCEL ---
  console.log("Limpiando registros antiguos e insertando productos de Excel en Supabase...");
  
  // Limpiamos la base de datos (por si se vuelve a correr el script)
  const { error: delTransError } = await supabase.from('transactions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  if (delTransError) console.error("Error al limpiar transacciones:", delTransError);

  const { error: delProdError } = await supabase.from('products').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  if (delProdError) {
    console.error("Error crítico al limpiar productos:", delProdError);
    process.exit(1);
  }

  // Insertar en Supabase en lotes de 100 para evitar límites
  const insertedProducts = [];
  const chunkSize = 100;
  for (let i = 0; i < excelProducts.length; i += chunkSize) {
    const chunk = excelProducts.slice(i, i + chunkSize);
    const { data, error } = await supabase.from('products').insert(chunk).select();
    if (error) {
      console.error(`Error al insertar lote de productos (${i}-${i+chunkSize}):`, error);
      process.exit(1);
    }
    if (data) insertedProducts.push(...data);
  }

  console.log(`Insertados exitosamente ${insertedProducts.length} productos en Supabase.`);

  // Crear mapa para búsquedas locales rápidas
  const productMap = new Map();
  insertedProducts.forEach(p => {
    productMap.set(normalizeStr(p.name), p);
  });

  // --- PASO 4: MAPEAR EGRESOS Y CREAR PRODUCTOS EN 0 SI ES NECESARIO ---
  console.log("Procesando egresos y creando productos faltantes con stock inicial en 0...");
  
  const finalTransactions = [];
  const productsToCreateInZero = [];

  for (const eg of rawEgresos) {
    const normEgName = normalizeStr(eg.name);
    
    // Buscar si hay mapeo explícito
    let mapping = explicitMappings[normEgName];
    if (!mapping) {
      // Buscar coincidencia parcial si no hay mapeo explícito
      for (const [key, mapObj] of Object.entries(explicitMappings)) {
        if (normEgName.includes(key) || key.includes(normEgName)) {
          mapping = mapObj;
          break;
        }
      }
    }

    let targetProduct = null;

    if (mapping) {
      if (mapping.action === 'match') {
        // Buscar el producto en nuestro mapa de productos insertados
        const normTarget = normalizeStr(mapping.target);
        targetProduct = productMap.get(normTarget);
        
        // Búsqueda parcial de respaldo
        if (!targetProduct) {
          for (const [nameKey, prodObj] of productMap.entries()) {
            if (nameKey.includes(normTarget) || normTarget.includes(nameKey)) {
              targetProduct = prodObj;
              break;
            }
          }
        }
      }
    } else {
      // Si no hay mapeo explícito, intentar buscar coincidencia directa en el mapa
      targetProduct = productMap.get(normEgName);
      if (!targetProduct) {
        for (const [nameKey, prodObj] of productMap.entries()) {
          if (nameKey.includes(normEgName) || normEgName.includes(nameKey)) {
            targetProduct = prodObj;
            break;
          }
        }
      }
    }

    if (!targetProduct) {
      // Producto no encontrado -> Se creará con stock inicial en 0 (Opción A)
      const finalName = (mapping && mapping.name) || eg.name.charAt(0).toUpperCase() + eg.name.slice(1);
      const finalCat = (mapping && mapping.category) || defaultCategories[Object.keys(defaultCategories).find(k => normEgName.includes(k))] || 'Insumos Nuevos';
      const finalUnitsBox = (mapping && mapping.units_per_box) || 1;

      console.log(`Producto no encontrado para egreso "${eg.name}". Se creará "${finalName}" en categoría "${finalCat}" con stock 0.`);
      
      // Para evitar duplicar si el mismo egreso no registrado sale más de una vez
      const alreadyPending = productsToCreateInZero.find(p => normalizeStr(p.name) === normalizeStr(finalName));
      if (!alreadyPending) {
        productsToCreateInZero.push({
          name: finalName,
          description: "Producto importado automáticamente desde Egresos no registrados",
          category: finalCat,
          units_per_box: finalUnitsBox,
          initial_stock: 0,
          current_stock: 0
        });
      }
    }
  }

  // Insertar productos nuevos con stock 0 en Supabase
  if (productsToCreateInZero.length > 0) {
    const { data: newProds, error: errNew } = await supabase.from('products').insert(productsToCreateInZero).select();
    if (errNew) {
      console.error("Error al crear productos con stock 0:", errNew);
      process.exit(1);
    }
    if (newProds) {
      console.log(`Creados ${newProds.length} nuevos productos con stock 0.`);
      newProds.forEach(p => {
        productMap.set(normalizeStr(p.name), p);
        insertedProducts.push(p);
      });
    }
  }

  // --- PASO 5: MIGRAR LAS TRANSACCIONES ---
  console.log("Registrando transacciones de egresos en Supabase...");

  for (const eg of rawEgresos) {
    const normEgName = normalizeStr(eg.name);
    let targetProduct = null;
    let unitType = 'caja'; // Por defecto restamos de stock entero

    // Intentar buscar de nuevo en el mapa actualizado
    let mapping = explicitMappings[normEgName];
    if (!mapping) {
      for (const [key, mapObj] of Object.entries(explicitMappings)) {
        if (normEgName.includes(key) || key.includes(normEgName)) {
          mapping = mapObj;
          break;
        }
      }
    }

    if (mapping) {
      if (mapping.action === 'match') {
        const normTarget = normalizeStr(mapping.target);
        targetProduct = productMap.get(normTarget);
        if (!targetProduct) {
          for (const [nameKey, prodObj] of productMap.entries()) {
            if (nameKey.includes(normTarget) || normTarget.includes(nameKey)) {
              targetProduct = prodObj;
              break;
            }
          }
        }
        unitType = mapping.unit_type || 'caja';
      } else if (mapping.action === 'create') {
        targetProduct = productMap.get(normalizeStr(mapping.name));
        unitType = 'unidad'; // Si es creado para egreso individual, restamos en unidades
      }
    } else {
      targetProduct = productMap.get(normEgName);
      if (!targetProduct) {
        for (const [nameKey, prodObj] of productMap.entries()) {
          if (nameKey.includes(normEgName) || normEgName.includes(nameKey)) {
            targetProduct = prodObj;
            break;
          }
        }
      }
      unitType = 'unidad'; // Por defecto para lo no listado
    }

    if (targetProduct) {
      // Calcular cantidad equivalente en cajas
      const qty = eg.qty;
      const unitsPerBox = targetProduct.units_per_box || 1;
      let qtyInBoxes = qty;

      if (unitType === 'unidad') {
        qtyInBoxes = qty / unitsPerBox;
      }

      finalTransactions.push({
        product_id: targetProduct.id,
        type: 'egreso',
        quantity: qty,
        unit_type: unitType,
        quantity_in_boxes: qtyInBoxes,
        date: new Date().toISOString().split('T')[0], // Usar fecha de hoy
        notes: `Egreso importado - Batch ${eg.batch} (${eg.rawLine})`
      });
    } else {
      console.warn(`ADVERTENCIA: No se pudo asociar el egreso: "${eg.rawLine}" a ningún producto.`);
    }
  }

  // Insertar transacciones en Supabase
  if (finalTransactions.length > 0) {
    const { data: txs, error: txErr } = await supabase.from('transactions').insert(finalTransactions).select();
    if (txErr) {
      console.error("Error al registrar transacciones de egreso:", txErr);
      process.exit(1);
    }
    console.log(`Registradas exitosamente ${txs.length} transacciones en la base de datos.`);
  }

  console.log("\n=======================================================");
  console.log("¡MIGRACIÓN COMPLETADA CON ÉXITO!");
  console.log(`- Productos insertados (Excel): ${excelProducts.length}`);
  console.log(`- Productos creados con stock 0 (TXT): ${productsToCreateInZero.length}`);
  console.log(`- Transacciones de egreso registradas: ${finalTransactions.length}`);
  console.log("=======================================================\n");
}

run();
