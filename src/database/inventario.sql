CREATE DATABASE Inventario;
USE Inventario;

CREATE TABLE roles(
    id_rol INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(20) NOT NULL
);

CREATE TABLE usuarios(
    id_usuario INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    correo VARCHAR(100) UNIQUE NOT NULL,
    telefono VARCHAR(20), 
    password_hash VARCHAR(100) NOT NULL,
    id_rol INT NOT NULL,
    FOREIGN KEY (id_rol) REFERENCES roles(id_rol) 
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE categorias(
    id_categoria INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE productos(
    id_producto INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    precio_venta_actual DECIMAL(10,2) NOT NULL CHECK (precio_venta_actual > 0),
    stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
    id_categoria INT NOT NULL,
    FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria) 
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE proveedores (
    id_proveedor INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    rfc_nit VARCHAR(20) UNIQUE, 
    telefono VARCHAR(20),
    contacto_nombre VARCHAR(100) 
);

CREATE TABLE ventas(
    id_venta INT AUTO_INCREMENT PRIMARY KEY,
    total DECIMAL (10,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    id_usuario INT NOT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE detalle_ventas(
    id_detalle_venta INT AUTO_INCREMENT PRIMARY KEY,
    id_venta INT NOT NULL,
    id_producto INT NOT NULL,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_congelado DECIMAL(10,2) NOT NULL CHECK (precio_congelado > 0),
    UNIQUE (id_venta, id_producto),
    FOREIGN KEY (id_producto) REFERENCES productos(id_producto) ON DELETE RESTRICT,
    FOREIGN KEY (id_venta) REFERENCES ventas(id_venta) ON DELETE CASCADE
);

CREATE TABLE compras (
    id_compra INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,     
    id_proveedor INT NOT NULL,   
    fecha_compra TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_compra DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (total_compra >= 0),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT,
    FOREIGN KEY (id_proveedor) REFERENCES proveedores(id_proveedor) ON DELETE RESTRICT
);

CREATE TABLE detalle_compras (
    id_detalle_compra INT AUTO_INCREMENT PRIMARY KEY,
    id_compra INT NOT NULL,
    id_producto INT NOT NULL,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    costo_unitario_congelado DECIMAL(10,2) NOT NULL CHECK (costo_unitario_congelado > 0),
    UNIQUE (id_compra, id_producto),
    FOREIGN KEY (id_compra) REFERENCES compras(id_compra) ON DELETE CASCADE,
    FOREIGN KEY (id_producto) REFERENCES productos(id_producto) ON DELETE RESTRICT
);

CREATE TABLE ajustes_stock (
    id_ajuste INT PRIMARY KEY AUTO_INCREMENT,
    id_producto INT NOT NULL,
    id_usuario INT NOT NULL,
    cantidad INT NOT NULL,
    motivo ENUM('daño', 'robo', 'error de conteo', 'devolucion', 'otro') NOT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    comentario TEXT,
    FOREIGN KEY (id_producto) REFERENCES productos(id_producto) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT
);

DELIMITER //
CREATE TRIGGER tg_restar_stock_venta
AFTER INSERT ON detalle_ventas
FOR EACH ROW
BEGIN
    UPDATE productos 
    SET stock = stock - NEW.cantidad 
    WHERE id_producto = NEW.id_producto;
END;
//
DELIMITER ;

DELIMITER //
CREATE TRIGGER tg_sumar_stock_compra
AFTER INSERT ON detalle_compras
FOR EACH ROW
BEGIN
    UPDATE productos 
    SET stock = stock + NEW.cantidad 
    WHERE id_producto = NEW.id_producto;
END;
//
DELIMITER ;

DELIMITER //
CREATE TRIGGER tg_ajustar_stock_manual
AFTER INSERT ON ajustes_stock
FOR EACH ROW
BEGIN
    UPDATE productos 
    SET stock = stock + NEW.cantidad 
    WHERE id_producto = NEW.id_producto;
END;
//
DELIMITER ;

CREATE VIEW vista_inventario_critico AS
SELECT 
    p.id_producto,
    p.nombre AS producto,
    p.stock,
    c.nombre AS categoria
FROM productos p
JOIN categorias c ON p.id_categoria = c.id_categoria
WHERE p.stock <= 5;



