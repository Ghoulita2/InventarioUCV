import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { 
  Package, ArrowUpRight, ArrowDownRight, Search, Plus, FileText, 
  Settings, CheckCircle, AlertTriangle, AlertCircle, Edit, Trash2, X, Download, Filter, Save, History, ListFilter, RotateCcw
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

// Inicializar cliente Supabase desde .env o localStorage
const initialUrl = import.meta.env.VITE_SUPABASE_URL || localStorage.getItem('supabase_url') || '';
const initialKey = import.meta.env.VITE_SUPABASE_ANON_KEY || localStorage.getItem('supabase_anon_key') || '';

export default function App() {
  // Configuración de Supabase
  const [supabaseUrl, setSupabaseUrl] = useState(initialUrl);
  const [supabaseKey, setSupabaseKey] = useState(initialKey);
  const [supabase, setSupabase] = useState(null);
  const [isConfigured, setIsConfigured] = useState(false);
  const [configError, setConfigError] = useState('');

  // Estados de la aplicación
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard, inventory, transactions, import-view
  const [products, setProducts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Búsqueda y Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStockStatus, setSelectedStockStatus] = useState('All'); // All, In Stock, Critical, Out of Stock
  
  // Modales
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  
  // Formulario Transacción
  const [txForm, setTxForm] = useState({
    product_id: '',
    type: 'egreso',
    quantity: '',
    unit_type: 'unidad',
    notes: ''
  });

  // Formulario Producto
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    category: '',
    units_per_box: '1',
    initial_stock: '0'
  });

  // Edición rápida en tabla
  const [editingProductId, setEditingProductId] = useState(null);
  const [editProductForm, setEditProductForm] = useState({
    name: '',
    description: '',
    category: '',
    units_per_box: 1,
    initial_stock: 0
  });

  // 1. Configurar cliente Supabase al inicio
  useEffect(() => {
    if (supabaseUrl && supabaseKey) {
      try {
        const client = createClient(supabaseUrl, supabaseKey);
        setSupabase(client);
        setIsConfigured(true);
        setConfigError('');
      } catch (err) {
        setConfigError('URL o Key de Supabase inválida.');
        setIsConfigured(false);
      }
    }
  }, [supabaseUrl, supabaseKey]);

  // 2. Cargar datos cuando esté configurado
  useEffect(() => {
    if (isConfigured && supabase) {
      fetchData();
    }
  }, [isConfigured]);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      // Cargar productos ordenados por nombre
      const { data: prods, error: prodErr } = await supabase
        .from('products')
        .select('*')
        .order('name', { ascending: true });

      if (prodErr) throw prodErr;

      // Cargar transacciones ordenadas por fecha reciente
      const { data: txs, error: txErr } = await supabase
        .from('transactions')
        .select(`
          *,
          products (
            name,
            units_per_box
          )
        `)
        .order('created_at', { ascending: false });

      if (txErr) throw txErr;

      setProducts(prods || []);
      setTransactions(txs || []);
    } catch (err) {
      console.error(err);
      setErrorMsg('Error al conectar con las tablas de Supabase. ¿Ya ejecutaste el script SQL?');
    } finally {
      setLoading(false);
    }
  };

  // Guardar configuración manual de Supabase
  const handleSaveConfig = (e) => {
    e.preventDefault();
    if (!supabaseUrl.trim() || !supabaseKey.trim()) {
      setConfigError('Ambos campos son requeridos.');
      return;
    }
    localStorage.setItem('supabase_url', supabaseUrl);
    localStorage.setItem('supabase_anon_key', supabaseKey);
    setIsConfigured(true);
  };

  // Desconectar / Limpiar credenciales
  const handleDisconnect = () => {
    localStorage.removeItem('supabase_url');
    localStorage.removeItem('supabase_anon_key');
    setSupabaseUrl('');
    setSupabaseKey('');
    setSupabase(null);
    setIsConfigured(false);
  };

  // Crear Producto Nuevo
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    if (!productForm.name.trim()) return;

    setLoading(true);
    try {
      const unitsPerBox = parseInt(productForm.units_per_box, 10) || 1;
      const initialStock = parseFloat(productForm.initial_stock) || 0;

      const { data, error } = await supabase
        .from('products')
        .insert({
          name: productForm.name.trim(),
          description: productForm.description.trim() || null,
          category: productForm.category.trim() || 'Sin Categoría',
          units_per_box: unitsPerBox,
          initial_stock: initialStock,
          current_stock: initialStock // El trigger lo actualizará pero lo inicializamos igual
        })
        .select();

      if (error) throw error;

      setIsProductModalOpen(false);
      setProductForm({ name: '', description: '', category: '', units_per_box: '1', initial_stock: '0' });
      await fetchData();
    } catch (err) {
      alert('Error al crear producto: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Guardar Edición Rápida
  const handleSaveEditProduct = async (id) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('products')
        .update({
          name: editProductForm.name,
          description: editProductForm.description,
          category: editProductForm.category,
          units_per_box: parseInt(editProductForm.units_per_box, 10) || 1,
          initial_stock: parseFloat(editProductForm.initial_stock) || 0
        })
        .eq('id', id);

      if (error) throw error;
      setEditingProductId(null);
      await fetchData();
    } catch (err) {
      alert('Error al actualizar: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Eliminar Producto
  const handleDeleteProduct = async (id, name) => {
    if (!confirm(`¿Estás seguro de eliminar el producto "${name}"? Se borrarán también todas sus transacciones asociadas.`)) return;
    setLoading(true);
    try {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      await fetchData();
    } catch (err) {
      alert('Error al eliminar: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Reiniciar Inventario (Vaciar todo a 0)
  const handleResetInventory = async () => {
    if (resetConfirmText.trim().toUpperCase() !== 'REINICIAR') return;
    setLoading(true);
    try {
      // 1. Eliminar todas las transacciones
      const { error: txErr } = await supabase
        .from('transactions')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      if (txErr) throw txErr;

      // 2. Eliminar todos los productos
      const { error: prodErr } = await supabase
        .from('products')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      if (prodErr) throw prodErr;

      setIsResetModalOpen(false);
      setResetConfirmText('');
      await fetchData();
      alert('¡El inventario ha sido vaciado por completo! Ahora puedes comenzar a registrar productos desde 0.');
    } catch (err) {
      alert('Error al reiniciar inventario: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Crear Transacción Manual
  const handleCreateTransaction = async (e) => {
    e.preventDefault();
    if (!txForm.product_id || !txForm.quantity) return;

    setLoading(true);
    try {
      const product = products.find(p => p.id === txForm.product_id);
      if (!product) throw new Error('Producto no encontrado');

      const qty = parseFloat(txForm.quantity);
      const unitsPerBox = product.units_per_box || 1;
      let qtyInBoxes = qty;

      if (txForm.unit_type === 'unidad') {
        qtyInBoxes = qty / unitsPerBox;
      }

      const { error } = await supabase
        .from('transactions')
        .insert({
          product_id: txForm.product_id,
          type: txForm.type,
          quantity: qty,
          unit_type: txForm.unit_type,
          quantity_in_boxes: qtyInBoxes,
          notes: txForm.notes.trim() || null
        });

      if (error) throw error;

      setIsTxModalOpen(false);
      setTxForm({ product_id: '', type: 'egreso', quantity: '', unit_type: 'unidad', notes: '' });
      await fetchData();
    } catch (err) {
      alert('Error al registrar transacción: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Eliminar Transacción
  const handleDeleteTransaction = async (id) => {
    if (!confirm('¿Deseas eliminar esta transacción? El stock del producto se recalculará automáticamente.')) return;
    setLoading(true);
    try {
      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) throw error;
      await fetchData();
    } catch (err) {
      alert('Error al eliminar: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Iniciar edición en tabla
  const startEditing = (p) => {
    setEditingProductId(p.id);
    setEditProductForm({
      name: p.name,
      description: p.description || '',
      category: p.category || '',
      units_per_box: p.units_per_box,
      initial_stock: p.initial_stock
    });
  };

  // Exportar a Excel
  const exportToExcel = () => {
    const dataToExport = filteredProducts.map(p => {
      const currentStockCajas = parseFloat(p.current_stock);
      const currentStockUnits = currentStockCajas * p.units_per_box;
      
      // Formatear stock
      const stockCajasEnteras = Math.floor(currentStockCajas);
      const stockUnidadesSueltas = Math.round((currentStockCajas - stockCajasEnteras) * p.units_per_box);

      let stockFormateado = `${currentStockCajas.toFixed(2)} cajas`;
      if (p.units_per_box > 1) {
        stockFormateado = `${stockCajasEnteras} cajas y ${stockUnidadesSueltas} uds`;
      }

      return {
        'Producto': p.name,
        'Descripción': p.description || '',
        'Categoría': p.category || 'Sin Categoría',
        'Cajas por Caja': p.units_per_box,
        'Stock Inicial (Cajas)': p.initial_stock,
        'Stock Actual (Cajas)': currentStockCajas,
        'Total Unidades': currentStockUnits,
        'Formato Resumen': stockFormateado
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventario');
    XLSX.writeFile(workbook, 'Inventario_Donaciones.xlsx');
  };

  // Exportar a PDF
  const exportToPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    
    // Título y Branding
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(0, 102, 94); // Teal Primary
    doc.text('Inventario de Donaciones - Veterinaria UCV', 14, 15);
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 110, 120);
    doc.text(`Reporte generado el: ${new Date().toLocaleString()}`, 14, 21);

    const columns = [
      { title: "Producto", dataKey: "name" },
      { title: "Descripción", dataKey: "desc" },
      { title: "Categoría", dataKey: "category" },
      { title: "Uds/Caja", dataKey: "units" },
      { title: "Stock Inicial (Cajas)", dataKey: "initial" },
      { title: "Stock Actual (Cajas)", dataKey: "current" },
      { title: "Stock en Unidades", dataKey: "current_units" }
    ];

    const rows = filteredProducts.map(p => ({
      name: p.name,
      desc: p.description || '-',
      category: p.category || 'Sin Categoría',
      units: p.units_per_box,
      initial: p.initial_stock,
      current: parseFloat(p.current_stock).toFixed(2),
      current_units: Math.round(p.current_stock * p.units_per_box)
    }));

    doc.autoTable({
      columns: columns,
      body: rows,
      startY: 26,
      theme: 'grid',
      headStyles: { fillColor: [0, 120, 110], textColor: [255, 255, 255] },
      styles: { fontSize: 9, cellPadding: 2.5 }
    });

    doc.save('Inventario_Donaciones.pdf');
  };

  // Filtrado de productos en base a búsqueda y categorías
  const filteredProducts = products.filter(p => {
    const matchesSearch = 
      p.name.toLowerCase().includes(appliedSearch.toLowerCase()) || 
      (p.description && p.description.toLowerCase().includes(appliedSearch.toLowerCase()));
    
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    
    let matchesStock = true;
    if (selectedStockStatus === 'Critical') {
      matchesStock = p.current_stock > 0 && p.current_stock < 0.2; // Alerta de stock bajo (menos de 0.2 cajas)
    } else if (selectedStockStatus === 'Out of Stock') {
      matchesStock = p.current_stock <= 0;
    } else if (selectedStockStatus === 'In Stock') {
      matchesStock = p.current_stock >= 0.2;
    }

    return matchesSearch && matchesCategory && matchesStock;
  });

  // Lista única de categorías
  const categoriesList = ['All', ...new Set(products.map(p => p.category).filter(Boolean))];

  // Cálculos del Dashboard
  const totalProductsCount = products.length;
  const criticalStockCount = products.filter(p => p.current_stock > 0 && p.current_stock < 0.2).length;
  const outOfStockCount = products.filter(p => p.current_stock <= 0).length;
  const totalTransactionsCount = transactions.length;

  // Filtrar los egresos que provienen del TXT
  const importedEgresos = transactions.filter(t => t.notes && t.notes.includes('Egreso importado'));

  if (!isConfigured) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '1rem', backgroundColor: 'var(--bg-app)' }}>
        <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)', width: '100%', maxWidth: '480px', border: '1px solid var(--border-light)' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <div style={{ display: 'inline-flex', width: '56px', height: '56px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--primary)', color: 'white', alignItems: 'center', justifycontent: 'center', marginBottom: '1rem', fontSize: '1.75rem', fontWeight: '800', boxShadow: '0 4px 10px rgba(0, 163, 150, 0.3)' }}>
              V
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '800', letterSpacing: '-0.02em', color: 'var(--text-main)' }}>Inventario Veterinario UCV</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>Conecta tu aplicación a la base de datos de Supabase</p>
          </div>

          {configError && (
            <div style={{ backgroundColor: 'var(--danger-light)', color: 'var(--danger)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '500' }}>
              <AlertCircle size={16} />
              {configError}
            </div>
          )}

          <form onSubmit={handleSaveConfig}>
            <div className="form-group">
              <label>Supabase Project URL</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="https://xxxxxx.supabase.co" 
                value={supabaseUrl} 
                onChange={(e) => setSupabaseUrl(e.target.value)} 
                required
              />
            </div>
            <div className="form-group">
              <label>Supabase Anon Key</label>
              <input 
                type="password" 
                className="form-input" 
                placeholder="eyJhbGciOi..." 
                value={supabaseKey} 
                onChange={(e) => setSupabaseKey(e.target.value)} 
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }}>
              Conectar y Cargar Inventario
            </button>
          </form>

          <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--border-light)', paddingTop: '1rem', fontSize: '0.8rem', color: 'var(--text-light)', lineHeight: '1.4' }}>
            <p><strong>¿Cómo obtener esto?</strong> Entra a tu consola de Supabase, ve a <strong>Project Settings &gt; API</strong>, y copia la <code>Project URL</code> y la llave <code>anon public</code>.</p>
            <p style={{ marginTop: '0.5rem' }}>Asegúrate de haber corrido las consultas del archivo <code>supabase_setup.sql</code> en el SQL Editor de tu proyecto para crear las tablas necesarias.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="brand-section">
          <div className="brand-logo">V</div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="brand-title">Inventario Veterinario</span>
              <span className="brand-tag">Supabase</span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Control de Donaciones e Insumos UCV</p>
          </div>
        </div>

        <nav className="navigation-tabs">
          <button 
            className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            Dashboard
          </button>
          <button 
            className={`nav-tab ${activeTab === 'inventory' ? 'active' : ''}`}
            onClick={() => setActiveTab('inventory')}
          >
            Productos
          </button>
          <button 
            className={`nav-tab ${activeTab === 'transactions' ? 'active' : ''}`}
            onClick={() => setActiveTab('transactions')}
          >
            Movimientos
          </button>
          <button 
            className={`nav-tab ${activeTab === 'import-view' ? 'active' : ''}`}
            onClick={() => setActiveTab('import-view')}
          >
            Egresos Importados
          </button>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div className="connection-status">
            <div className="status-dot connected"></div>
            <span>Conectado</span>
          </div>
          <button className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }} onClick={handleDisconnect}>
            Desconectar
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-main">
        {errorMsg && (
          <div style={{ backgroundColor: 'var(--danger-light)', color: 'var(--danger)', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: '600' }}>
            <AlertCircle size={20} />
            <div>
              <p>{errorMsg}</p>
              <p style={{ fontSize: '0.8rem', fontWeight: '400', marginTop: '0.25rem' }}>Verifica si has corrido el script SQL en Supabase para crear las tablas 'products' y 'transactions'.</p>
            </div>
          </div>
        )}

        {/* LOADING INDICATOR */}
        {loading && (
          <div style={{ position: 'fixed', top: '10px', right: '10px', backgroundColor: 'var(--primary)', color: 'white', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', fontSize: '0.8rem', fontWeight: '600', zIndex: 1000, boxShadow: 'var(--shadow-md)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div className="spinner" style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid white', borderTopColor: 'transparent', animation: 'spin 1s linear infinite' }}></div>
            Cargando Supabase...
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        )}

        {/* ========================================================
            DASHBOARD VIEW
            ======================================================== */}
        {activeTab === 'dashboard' && (
          <div>
            <div className="page-header">
              <h1 className="page-title">Panel de Control</h1>
              <div className="page-actions">
                <button className="btn btn-danger" onClick={() => setIsResetModalOpen(true)}>
                  <RotateCcw size={18} /> Reiniciar Inventario
                </button>
                <button className="btn btn-primary" onClick={() => setIsTxModalOpen(true)}>
                  <Plus size={18} /> Registrar Movimiento
                </button>
              </div>
            </div>

            <div className="dashboard-grid">
              <div className="metric-card primary">
                <div className="metric-info">
                  <h3>Total Productos</h3>
                  <div className="metric-value">{totalProductsCount}</div>
                  <span className="metric-trend neutral">En inventario actual</span>
                </div>
                <div className="metric-icon">
                  <Package size={24} />
                </div>
              </div>

              <div className="metric-card success">
                <div className="metric-info">
                  <h3>Total Movimientos</h3>
                  <div className="metric-value">{totalTransactionsCount}</div>
                  <span className="metric-trend up">
                    <History size={12} /> {importedEgresos.length} del TXT
                  </span>
                </div>
                <div className="metric-icon">
                  <ArrowUpRight size={24} />
                </div>
              </div>

              <div className="metric-card warning">
                <div className="metric-info">
                  <h3>Stock Crítico</h3>
                  <div className="metric-value">{criticalStockCount}</div>
                  <span className="metric-trend down">Bajo de 0.2 cajas</span>
                </div>
                <div className="metric-icon">
                  <AlertTriangle size={24} />
                </div>
              </div>

              <div className="metric-card danger">
                <div className="metric-info">
                  <h3>Sin Stock</h3>
                  <div className="metric-value">{outOfStockCount}</div>
                  <span className="metric-trend down">Stock en 0 o negativo</span>
                </div>
                <div className="metric-icon">
                  <AlertCircle size={24} />
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', marginTop: '2rem' }}>
              {/* Alertas de Stock Bajo */}
              <div className="table-card" style={{ padding: '1.5rem' }}>
                <h2 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertTriangle size={18} style={{ color: 'var(--warning)' }} />
                  Alertas de Reabastecimiento Crítico
                </h2>
                
                {products.filter(p => p.current_stock < 0.2).length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    <CheckCircle size={32} style={{ color: 'var(--success)', marginBottom: '0.5rem' }} />
                    <p>Todo el inventario está en niveles óptimos.</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {products.filter(p => p.current_stock < 0.2).slice(0, 5).map(p => {
                      const inUnits = Math.round(p.current_stock * p.units_per_box);
                      return (
                        <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', backgroundColor: 'var(--bg-app)', borderRadius: 'var(--radius-sm)', borderLeft: `4px solid ${p.current_stock <= 0 ? 'var(--danger)' : 'var(--warning)'}` }}>
                          <div>
                            <span style={{ fontWeight: '600', color: 'var(--text-main)' }}>{p.name}</span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '0.75rem' }}>({p.category})</span>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span style={{ fontWeight: '700', color: p.current_stock <= 0 ? 'var(--danger)' : 'var(--warning)' }}>
                              {parseFloat(p.current_stock).toFixed(2)} cajas
                            </span>
                            {p.units_per_box > 1 && (
                              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{inUnits} unidades</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recientes */}
              <div className="table-card" style={{ padding: '1.5rem' }}>
                <h2 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <History size={18} />
                  Últimos Movimientos
                </h2>
                {transactions.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '2rem' }}>No hay transacciones registradas.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {transactions.slice(0, 5).map(tx => (
                      <div key={tx.id} style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', fontSize: '0.9rem' }}>
                        <div style={{ padding: '0.35rem', borderRadius: 'var(--radius-sm)', backgroundColor: tx.type === 'ingreso' ? 'var(--success-light)' : 'var(--danger-light)', color: tx.type === 'ingreso' ? 'var(--success)' : 'var(--danger)' }}>
                          {tx.type === 'ingreso' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                        </div>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontWeight: '600', color: 'var(--text-main)' }}>{tx.products?.name || 'Producto Eliminado'}</p>
                          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {tx.quantity} {tx.unit_type === 'caja' ? 'cajas' : 'unidades'} | {new Date(tx.date).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            INVENTORY TABLE VIEW
            ======================================================== */}
        {activeTab === 'inventory' && (
          <div>
            <div className="page-header">
              <h1 className="page-title">Inventario de Insumos</h1>
              <div className="page-actions">
                <button className="btn btn-secondary" onClick={exportToExcel}>
                  <Download size={18} /> Exportar Excel
                </button>
                <button className="btn btn-secondary" onClick={exportToPDF}>
                  <FileText size={18} /> Exportar PDF
                </button>
                <button className="btn btn-danger" onClick={() => setIsResetModalOpen(true)}>
                  <RotateCcw size={18} /> Reiniciar Inventario
                </button>
                <button className="btn btn-primary" onClick={() => setIsProductModalOpen(true)}>
                  <Plus size={18} /> Nuevo Producto
                </button>
              </div>
            </div>

            {/* BARRA DE CONTROLES (BÚSQUEDA Y FILTRADO) */}
            <div className="controls-bar">
              {/* LUPA SEARCH */}
              <div className="search-container">
                <button 
                  className="search-button-lupa"
                  onClick={() => setAppliedSearch(searchTerm)}
                  title="Haz clic para buscar"
                >
                  <Search />
                </button>
                <input 
                  type="text" 
                  className="search-input" 
                  placeholder="Escribe y presiona Enter o haz clic en la lupa..." 
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    if (e.target.value === '') setAppliedSearch('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setAppliedSearch(searchTerm);
                  }}
                />
              </div>

              {/* FILTROS */}
              <div className="filters-container">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Filter size={16} style={{ color: 'var(--text-muted)' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-muted)' }}>Categoría:</span>
                </div>
                <select 
                  className="filter-select"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                >
                  {categoriesList.map(cat => (
                    <option key={cat} value={cat}>{cat === 'All' ? 'Todas las Categorías' : cat}</option>
                  ))}
                </select>

                <select 
                  className="filter-select"
                  value={selectedStockStatus}
                  onChange={(e) => setSelectedStockStatus(e.target.value)}
                >
                  <option value="All">Todos los Stocks</option>
                  <option value="In Stock">En Stock Adecuado</option>
                  <option value="Critical">Stock Crítico (&lt;0.2)</option>
                  <option value="Out of Stock">Sin Stock (0 o Negativo)</option>
                </select>
              </div>
            </div>

            {/* TABLA DE PRODUCTOS */}
            <div className="table-card">
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '22%' }}>Artículo</th>
                      <th style={{ width: '25%' }}>Descripción</th>
                      <th style={{ width: '15%' }}>Categoría</th>
                      <th style={{ width: '12%' }}>Uds por Caja</th>
                      <th style={{ width: '10%', textAlign: 'right' }}>Inicial (Cajas)</th>
                      <th style={{ width: '10%', textAlign: 'right' }}>Actual (Cajas)</th>
                      <th style={{ width: '8%', textAlign: 'center' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: '3rem' }}>
                          <div className="empty-state">
                            <Package />
                            <h3>No se encontraron productos</h3>
                            <p>Intenta con otros términos de búsqueda o filtros.</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map(p => {
                        const isEditing = editingProductId === p.id;
                        const stockVal = parseFloat(p.current_stock);
                        const isCritical = stockVal > 0 && stockVal < 0.2;
                        const isOut = stockVal <= 0;

                        // Cálculos unidades
                        const totalUnits = Math.round(stockVal * p.units_per_box);
                        const integerBoxes = Math.floor(stockVal);
                        const remainderUnits = Math.round((stockVal - integerBoxes) * p.units_per_box);

                        return (
                          <tr key={p.id} className={isCritical ? 'low-stock' : ''}>
                            {isEditing ? (
                              <>
                                <td>
                                  <input 
                                    type="text" 
                                    className="table-edit-input" 
                                    value={editProductForm.name} 
                                    onChange={(e) => setEditProductForm({ ...editProductForm, name: e.target.value })}
                                  />
                                </td>
                                <td>
                                  <input 
                                    type="text" 
                                    className="table-edit-input" 
                                    value={editProductForm.description} 
                                    onChange={(e) => setEditProductForm({ ...editProductForm, description: e.target.value })}
                                  />
                                </td>
                                <td>
                                  <input 
                                    type="text" 
                                    className="table-edit-input" 
                                    value={editProductForm.category} 
                                    onChange={(e) => setEditProductForm({ ...editProductForm, category: e.target.value })}
                                  />
                                </td>
                                <td>
                                  <input 
                                    type="number" 
                                    className="table-edit-input" 
                                    value={editProductForm.units_per_box} 
                                    onChange={(e) => setEditProductForm({ ...editProductForm, units_per_box: parseInt(e.target.value, 10) || 1 })}
                                  />
                                </td>
                                <td>
                                  <input 
                                    type="number" 
                                    step="0.01"
                                    className="table-edit-input" 
                                    style={{ textAlign: 'right' }}
                                    value={editProductForm.initial_stock} 
                                    onChange={(e) => setEditProductForm({ ...editProductForm, initial_stock: parseFloat(e.target.value) || 0 })}
                                  />
                                </td>
                                <td style={{ textAlign: 'right', fontWeight: 'bold' }}>
                                  {parseFloat(p.current_stock).toFixed(2)}
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <div style={{ display: 'flex', gap: '0.25rem', justifyContent: 'center' }}>
                                    <button className="btn btn-success btn-icon-only" title="Guardar" onClick={() => handleSaveEditProduct(p.id)}>
                                      <Save size={14} />
                                    </button>
                                    <button className="btn btn-secondary btn-icon-only" title="Cancelar" onClick={() => setEditingProductId(null)}>
                                      <X size={14} />
                                    </button>
                                  </div>
                                </td>
                              </>
                            ) : (
                              <>
                                <td style={{ fontWeight: '600' }}>{p.name}</td>
                                <td style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{p.description || '-'}</td>
                                <td>
                                  <span className={`category-badge ${p.category ? p.category.toLowerCase().split(' ')[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "") : ''}`}>
                                    {p.category || 'Sin Categoría'}
                                  </span>
                                </td>
                                <td style={{ textAlign: 'center' }}>{p.units_per_box}</td>
                                <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{p.initial_stock}</td>
                                <td style={{ textAlign: 'right' }}>
                                  <div className="stock-display">
                                    <span className="stock-main">
                                      <span className="stock-cajas">{stockVal.toFixed(2)}</span>
                                      {isOut && <span className="stock-status-pill out">Agotado</span>}
                                      {isCritical && <span className="stock-status-pill critical">Bajo</span>}
                                    </span>
                                    {p.units_per_box > 1 && (
                                      <span className="stock-fraction">
                                        {integerBoxes} caj. y {remainderUnits} uds ({totalUnits} uds tot.)
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <div style={{ display: 'flex', gap: '0.25rem', justifyContent: 'center' }}>
                                    <button className="btn btn-secondary btn-icon-only" title="Editar" onClick={() => startEditing(p)}>
                                      <Edit size={14} />
                                    </button>
                                    <button className="btn btn-secondary btn-icon-only" style={{ color: 'var(--danger)' }} title="Eliminar" onClick={() => handleDeleteProduct(p.id, p.name)}>
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            TRANSACTIONS VIEW
            ======================================================== */}
        {activeTab === 'transactions' && (
          <div>
            <div className="page-header">
              <h1 className="page-title">Historial de Movimientos</h1>
              <div className="page-actions">
                <button className="btn btn-primary" onClick={() => setIsTxModalOpen(true)}>
                  <Plus size={18} /> Registrar Movimiento
                </button>
              </div>
            </div>

            <div className="table-card">
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '15%' }}>Fecha</th>
                      <th style={{ width: '25%' }}>Producto</th>
                      <th style={{ width: '10%' }}>Movimiento</th>
                      <th style={{ width: '15%', textAlign: 'right' }}>Cantidad</th>
                      <th style={{ width: '15%', textAlign: 'right' }}>Equivalencia Cajas</th>
                      <th style={{ width: '25%' }}>Notas</th>
                      <th style={{ width: '8%', textAlign: 'center' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: '3rem' }}>
                          <div className="empty-state">
                            <History size={48} />
                            <h3>No hay transacciones registradas</h3>
                            <p>Registra ingresos o egresos manuales para verlos aquí.</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      transactions.map(tx => (
                        <tr key={tx.id}>
                          <td>{new Date(tx.date).toLocaleDateString()}</td>
                          <td style={{ fontWeight: '600' }}>{tx.products?.name || 'Producto Eliminado'}</td>
                          <td>
                            <span style={{ 
                              display: 'inline-flex', 
                              alignItems: 'center', 
                              gap: '0.25rem',
                              padding: '0.2rem 0.6rem',
                              borderRadius: 'var(--radius-sm)',
                              fontSize: '0.75rem',
                              fontWeight: '600',
                              backgroundColor: tx.type === 'ingreso' ? 'var(--success-light)' : 'var(--danger-light)',
                              color: tx.type === 'ingreso' ? 'var(--success)' : 'var(--danger)'
                            }}>
                              {tx.type === 'ingreso' ? 'Ingreso' : 'Egreso'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 'bold' }}>
                            {tx.quantity} {tx.unit_type === 'caja' ? 'cajas' : 'uds'}
                          </td>
                          <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                            {parseFloat(tx.quantity_in_boxes).toFixed(2)} cajas
                          </td>
                          <td style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{tx.notes || '-'}</td>
                          <td style={{ textAlign: 'center' }}>
                            <button 
                              className="btn btn-secondary btn-icon-only" 
                              style={{ color: 'var(--danger)' }} 
                              title="Eliminar"
                              onClick={() => handleDeleteTransaction(tx.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            IMPORTED EGRESOS VIEW (TXT IMPORT CONSOLE)
            ======================================================== */}
        {activeTab === 'import-view' && (
          <div>
            <div className="page-header">
              <h1 className="page-title">Egresos Importados (Archivo de Texto)</h1>
            </div>

            <div className="assistant-panel">
              <div className="assistant-info-alert">
                <CheckCircle size={20} />
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '0.25rem' }}>Egresos No Registrados Conciliados</h3>
                  <p>Esta pestaña muestra los movimientos de egresos importados automáticamente a Supabase desde el archivo <code>Egresos no registrados.txt</code>. El stock actual de cada artículo ya contempla estas reducciones.</p>
                </div>
              </div>

              <div className="assistant-list">
                {importedEgresos.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                    <Package size={48} />
                    <h3>No se encontraron egresos importados en la base de datos</h3>
                    <p>Ejecuta el script de migración <code>import_to_supabase.js</code> para cargar los datos del archivo de texto.</p>
                  </div>
                ) : (
                  importedEgresos.map(tx => {
                    const matchedProd = products.find(p => p.id === tx.product_id);
                    const isNewInZero = matchedProd && matchedProd.initial_stock === 0;

                    return (
                      <div key={tx.id} className={`assistant-item ${isNewInZero ? 'created-new' : 'matched-existing'}`}>
                        <div className="assistant-row-main">
                          <div className="assistant-details">
                            <span className={`item-badge-action ${isNewInZero ? 'create' : 'match'}`}>
                              {isNewInZero ? 'Creado en stock 0' : 'Mapeado a existente'}
                            </span>
                            <div className="assistant-source-text" style={{ marginTop: '0.25rem' }}>
                              {tx.notes?.replace('Egreso importado - ', '') || 'Egreso importado'}
                            </div>
                            <div className="assistant-target-info">
                              <span>Mapeado a:</span>
                              <strong>{tx.products?.name}</strong>
                              <span>({matchedProd?.category || 'Sin Categoría'})</span>
                            </div>
                          </div>

                          <div className="assistant-item-qty">
                            <div className="assistant-qty-number">-{tx.quantity}</div>
                            <div className="assistant-qty-type">{tx.unit_type === 'caja' ? 'Cajas' : 'Unidades'}</div>
                          </div>
                        </div>

                        {isNewInZero && (
                          <div style={{ marginTop: '0.5rem', backgroundColor: 'white', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', color: 'var(--text-muted)', border: '1px solid var(--border-light)', display: 'flex', justifycontent: 'space-between', alignItems: 'center' }}>
                            <span>Este producto no existía en el Excel. Se registró con stock inicial de <strong>0 cajas</strong>. El stock actual es de <strong>{matchedProd?.current_stock} cajas</strong>.</span>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                              onClick={() => {
                                setActiveTab('inventory');
                                startEditing(matchedProd);
                              }}
                            >
                              Editar Stock Inicial
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ========================================================
          MODAL: REGISTRAR TRANSACCIÓN (INGRESO / EGRESO)
          ======================================================== */}
      {isTxModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Registrar Movimiento</h2>
              <button className="modal-close-btn" onClick={() => setIsTxModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateTransaction}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Tipo de Movimiento</label>
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', textTransform: 'none', fontWeight: '500', color: 'var(--text-main)', margin: 0 }}>
                      <input 
                        type="radio" 
                        name="tx_type" 
                        value="egreso" 
                        checked={txForm.type === 'egreso'}
                        onChange={(e) => setTxForm({ ...txForm, type: e.target.value })}
                        style={{ accentColor: 'var(--danger)' }}
                      />
                      <span style={{ color: 'var(--danger)', fontWeight: 'bold' }}>Egreso (Salida)</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', textTransform: 'none', fontWeight: '500', color: 'var(--text-main)', margin: 0 }}>
                      <input 
                        type="radio" 
                        name="tx_type" 
                        value="ingreso" 
                        checked={txForm.type === 'ingreso'}
                        onChange={(e) => setTxForm({ ...txForm, type: e.target.value })}
                        style={{ accentColor: 'var(--success)' }}
                      />
                      <span style={{ color: 'var(--success)', fontWeight: 'bold' }}>Ingreso (Donación / Entrada)</span>
                    </label>
                  </div>
                </div>

                <div className="form-group">
                  <label>Producto / Artículo</label>
                  <select 
                    className="form-select"
                    value={txForm.product_id}
                    onChange={(e) => setTxForm({ ...txForm, product_id: e.target.value })}
                    required
                  >
                    <option value="">Selecciona un producto...</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.category})</option>
                    ))}
                  </select>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Cantidad</label>
                    <input 
                      type="number" 
                      step="0.01"
                      className="form-input" 
                      placeholder="0.00"
                      value={txForm.quantity}
                      onChange={(e) => setTxForm({ ...txForm, quantity: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Unidad de Registro</label>
                    <select 
                      className="form-select"
                      value={txForm.unit_type}
                      onChange={(e) => setTxForm({ ...txForm, unit_type: e.target.value })}
                      required
                    >
                      <option value="unidad">Unidades Individuales</option>
                      <option value="caja">Cajas Completas</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label>Notas / Observaciones</label>
                  <textarea 
                    className="form-textarea" 
                    placeholder="Detalles sobre la donación o salida..."
                    value={txForm.notes}
                    onChange={(e) => setTxForm({ ...txForm, notes: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsTxModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Guardar Movimiento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: NUEVO PRODUCTO
          ======================================================== */}
      {isProductModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Nuevo Producto</h2>
              <button className="modal-close-btn" onClick={() => setIsProductModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateProduct}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Nombre del Artículo</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Ej. Albendazol"
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Descripción</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Ej. Suspensión 10% 250ml"
                    value={productForm.description}
                    onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Categoría</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Ej. Desparasitante"
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Unidades por Caja</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      placeholder="1"
                      value={productForm.units_per_box}
                      onChange={(e) => setProductForm({ ...productForm, units_per_box: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Stock Inicial (Cajas)</label>
                    <input 
                      type="number" 
                      step="0.01"
                      className="form-input" 
                      placeholder="0.00"
                      value={productForm.initial_stock}
                      onChange={(e) => setProductForm({ ...productForm, initial_stock: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsProductModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Crear Producto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: REINICIAR INVENTARIO
          ======================================================== */}
      {isResetModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ color: 'var(--danger)' }}>
                <RotateCcw size={20} /> Reiniciar Inventario
              </h2>
              <button 
                className="modal-close-btn" 
                onClick={() => { setIsResetModalOpen(false); setResetConfirmText(''); }}
              >
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ backgroundColor: 'var(--danger-light)', color: 'var(--danger)', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.25rem', fontSize: '0.9rem', lineHeight: '1.5' }}>
                <strong>¡Atención! Esta acción es irreversible.</strong>
                <p style={{ marginTop: '0.25rem' }}>
                  Esta opción eliminará <strong>todos los productos</strong> y <strong>todas las transacciones</strong> del sistema. El inventario quedará vaciado por completo para que puedas comenzar a registrar productos desde 0.
                </p>
              </div>

              <div className="form-group">
                <label>Para confirmar, escribe <strong>REINICIAR</strong> en el campo de texto:</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Escribe REINICIAR"
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => { setIsResetModalOpen(false); setResetConfirmText(''); }}
              >
                Cancelar
              </button>
              <button 
                type="button" 
                className="btn btn-danger"
                disabled={resetConfirmText.trim().toUpperCase() !== 'REINICIAR'}
                style={{ 
                  opacity: resetConfirmText.trim().toUpperCase() === 'REINICIAR' ? 1 : 0.5, 
                  cursor: resetConfirmText.trim().toUpperCase() === 'REINICIAR' ? 'pointer' : 'not-allowed' 
                }}
                onClick={handleResetInventory}
              >
                <RotateCcw size={16} /> Vaciar y Reiniciar Inventario
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
