-- INSTRUCCIONES: Copia todo este código SQL y pégalo en el SQL Editor de tu proyecto de Supabase, luego haz clic en "Run".

-- 1. Habilitar extensión UUID
create extension if not exists "uuid-ossp";

-- 2. Eliminar tablas previas si existen (limpieza)
drop trigger if exists trigger_recalc_stock_transaction on transactions;
drop trigger if exists trigger_recalc_stock_product on products;
drop function if exists trg_recalc_stock_on_transaction();
drop function if exists trg_recalc_stock_on_product_update();
drop function if exists recalculate_current_stock(uuid);
drop table if exists transactions;
drop table if exists products;

-- 3. Crear Tabla de Productos
create table products (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  description text,
  category text,
  units_per_box integer default 1, -- Cantidad de unidades por caja (ej: 100 para guantes)
  initial_stock numeric default 0, -- Stock inicial (representado en cajas o paquetes enteros)
  current_stock numeric default 0, -- Stock actual recalculado automáticamente en cajas
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Crear Tabla de Transacciones (Movimientos de Inventario)
create table transactions (
  id uuid default gen_random_uuid() primary key,
  product_id uuid references products(id) on delete cascade not null,
  type text not null check (type in ('ingreso', 'egreso')),
  quantity numeric not null, -- Cantidad registrada (ej. 2 si son cajas, o 20 si son unidades)
  unit_type text not null check (unit_type in ('caja', 'unidad')), -- Unidad usada en el registro
  quantity_in_boxes numeric not null, -- Cantidad estandarizada en cajas (para cálculos de stock)
  date date not null default current_date,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5. Crear Índices de búsqueda
create index idx_products_name on products(name);
create index idx_products_category on products(category);
create index idx_transactions_product_id on transactions(product_id);

-- 6. Función para Recalcular el Stock Actual de un Producto
CREATE OR REPLACE FUNCTION recalculate_current_stock(p_id UUID)
RETURNS VOID AS $$
DECLARE
  total_incomes NUMERIC := 0;
  total_expenses NUMERIC := 0;
  init_stock NUMERIC := 0;
BEGIN
  -- Obtener stock inicial del producto
  SELECT initial_stock INTO init_stock FROM products WHERE id = p_id;
  
  -- Sumar todos los ingresos (en unidades de caja)
  SELECT COALESCE(SUM(quantity_in_boxes), 0) INTO total_incomes 
  FROM transactions 
  WHERE product_id = p_id AND type = 'ingreso';
  
  -- Sumar todos los egresos (en unidades de caja)
  SELECT COALESCE(SUM(quantity_in_boxes), 0) INTO total_expenses 
  FROM transactions 
  WHERE product_id = p_id AND type = 'egreso';
  
  -- Actualizar el stock actual del producto (inicial + ingresos - egresos)
  UPDATE products 
  SET current_stock = init_stock + total_incomes - total_expenses
  WHERE id = p_id;
END;
$$ LANGUAGE plpgsql;

-- 7. Trigger para recalcular stock al registrar/editar/eliminar una transacción
CREATE OR REPLACE FUNCTION trg_recalc_stock_on_transaction()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'INSERT' OR TG_OP = 'UPDATE') THEN
    -- Recalcular para el producto de la transacción actual
    PERFORM recalculate_current_stock(NEW.product_id);
    
    -- Si se actualizó el product_id de la transacción, recalcular también para el anterior
    IF (TG_OP = 'UPDATE' AND OLD.product_id <> NEW.product_id) THEN
      PERFORM recalculate_current_stock(OLD.product_id);
    END IF;
  ELSIF (TG_OP = 'DELETE') THEN
    PERFORM recalculate_current_stock(OLD.product_id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_recalc_stock_transaction
AFTER INSERT OR UPDATE OR DELETE ON transactions
FOR EACH ROW
EXECUTE FUNCTION trg_recalc_stock_on_transaction();

-- 8. Trigger para recalcular stock al cambiar stock inicial o unidades por caja del producto
CREATE OR REPLACE FUNCTION trg_recalc_stock_on_product_update()
RETURNS TRIGGER AS $$
BEGIN
  -- Si cambian las unidades por caja o el stock inicial
  IF (OLD.initial_stock <> NEW.initial_stock OR OLD.units_per_box <> NEW.units_per_box) THEN
    -- Si cambian las unidades por caja, debemos recalcular el equivalente en cajas de las transacciones registradas en "unidades"
    IF (OLD.units_per_box <> NEW.units_per_box) THEN
      UPDATE transactions 
      SET quantity_in_boxes = quantity / NEW.units_per_box
      WHERE product_id = NEW.id AND unit_type = 'unidad';
    END IF;
    
    -- Recalcular stock actual del producto
    PERFORM recalculate_current_stock(NEW.id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_recalc_stock_product
AFTER UPDATE ON products
FOR EACH ROW
EXECUTE FUNCTION trg_recalc_stock_on_product_update();
