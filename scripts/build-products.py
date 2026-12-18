#!/usr/bin/env python3
"""
Genera products.json para la tienda E/R a partir del Excel de facturas.

Uso (desde la carpeta del proyecto):
    python3 scripts/build-products.py ruta/al/archivo.xlsx
    python3 scripts/build-products.py ruta/al/archivo.xlsx --reset

Qué hace:
  * Lee SOLO la hoja "Facturas" y SOLO estas columnas: marca, artículo, código,
    cantidad y "Precio x2 en pesos". Ninguna otra columna (costos, precios de
    compra, ganancias, tasas de cambio, números de factura...) se lee ni se copia.
  * Ignora filas de subtotales, totales y resumen, y filas sin artículo o sin precio.
  * Redondea el precio hacia arriba al siguiente múltiplo de $5.000.
  * Conserva lo que ya editaste a mano en products.json (nombre, categoría, talla,
    estado, marca y fotos) para los productos que ya existían, buscándolos por
    código. Con --reset se ignora products.json y todo se regenera desde el Excel.
  * Resta lo vendido que anotó el inventario (scripts/vendidos.json) y guarda las
    unidades compradas en scripts/compras.json.
  * Busca fotos en img/ cuyo nombre empiece por el código del producto, por ejemplo
    img/196021773532.jpg, img/196021773532-2.jpg, img/196021773532-3.webp

Requisito: pip install openpyxl
"""
import argparse
import json
import math
import re
import sys
import unicodedata
from pathlib import Path

try:
    from openpyxl import load_workbook
except ImportError:
    sys.exit("Falta openpyxl. Instálalo con:  pip install openpyxl")

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "products.json"
COMPRAS = ROOT / "scripts" / "compras.json"     # unidades compradas por producto
VENDIDOS = ROOT / "scripts" / "vendidos.json"   # lo vendido, según el inventario
IMG = ROOT / "img"
SHEET = "Facturas"
REDONDEO = 5000
EXT_FOTOS = {".jpg", ".jpeg", ".png", ".webp", ".avif"}

# Únicos campos que se publican.
CAMPOS = ["id", "marca", "nombre", "categoria", "talla", "codigo",
          "unidades", "precio", "estado", "fotos"]

CATEGORIAS = [  # (categoría, palabras clave en el nombre; se revisan en orden)
    ("Perfumes", r"perfum|\bedp\b|\bedt\b|cologne|colonia|fragan|\d+\s?ml\b|eau de"),
    ("Gafas", r"gafas|sunglass|\d+\s?mm\b.*(round|butterfly|square|aviator|cat)|lentes"),
    ("Relojes", r"reloj|watch|\d+\s?mm\b"),
    ("Bolsos", r"bolso|bag|purse|cartera|monedero|pebbled|tote|backpack|morral|swingpack|crossbody|bandolera|clutch|wallet|billetera|satchel|shoulder"),
    ("Zapatos", r"zapat|tenis|sneaker|\bsnk\b|boot(?!cut)|bota|clog|sandal|loafer|heel|miller"),
    ("Medias y ropa interior", r"medias|socks?\b|no show|boxer|brief|ropa interior|\d+\s?pk\b|ankl"),
    ("Chaquetas y abrigos", r"chaqueta|jacket|abrigo|coat|puffer|parka|bomber|trench|softshell|anorak|anrk|vest\b|hdnt|hoody|hoodie"),
    ("Buzos y sacos", r"buzo|saco|sweater|sueter|crewneck|pullover|pull flc|fleece|cardigan"),
    ("Vestidos", r"vestido|dress(?! shirt)"),
    ("Polos y camisas", r"polo|camisa|shirt|button"),
    ("Camisetas", r"camiseta|t-?shirt|\btee\b|\bss\b|top\b"),
    ("Jeans y pantalones", r"jean|denim|pantal|pant|bootcut|flare|chino|jogger|short"),
]


def norm(s):
    """minúsculas, sin tildes, espacios simples"""
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", s).strip().lower()


def tipo_columna(h):
    h = norm(h)
    if not h:
        return None
    if "precio" in h and "x2" in h.replace(" ", "") and "peso" in h:
        return "precio"
    if h == "marca":
        return "marca"
    if h.startswith("articulo"):
        return "articulo"
    if h.startswith("codigo") or h in ("cod", "cod.", "ref", "referencia"):
        return "codigo"
    if h.startswith("cantidad") or h in ("cant", "cant."):
        return "cantidad"
    return None


def buscar_encabezado(ws):
    for fila in ws.iter_rows(min_row=1, max_row=40):
        cols = {}
        for celda in fila:
            t = tipo_columna(celda.value)
            if t and t not in cols:
                cols[t] = celda.column - 1
        if {"articulo", "precio"} <= cols.keys():
            faltan = {"marca", "codigo", "cantidad"} - cols.keys()
            if faltan:
                print(f"Aviso: no encontré las columnas {', '.join(sorted(faltan))}.")
            return fila[0].row, cols
    sys.exit('No encontré el encabezado en la hoja "Facturas". Debe tener las '
             'columnas "Artículo" y "Precio x2 en pesos".')


def numero(v):
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = re.sub(r"[^\d,.\-]", "", str(v))
    if not s:
        return None
    if s.count(".") > 1 or (s.count(".") == 1 and len(s.split(".")[1]) == 3 and "," not in s):
        s = s.replace(".", "")          # 925.000 -> 925000
    s = s.replace(",", ".") if s.count(",") == 1 and "." not in s else s.replace(",", "")
    try:
        return float(s)
    except ValueError:
        return None


def codigo_str(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


ES_RESUMEN = re.compile(r"\b(sub\s*-?\s*total|total(es)?|resumen|suma|gran total|ganancia|margen|envio|envío|impuestos? de importaci)", re.I)
SIN_MARCA = {"", "no indicada", "sin marca", "n/a", "na", "-", "otras", "otra"}


def separar_talla(nombre):
    talla = ""
    m = re.search(r",?\s*\btalla\s+([\w/.\-]+)\s*$", nombre, re.I)
    if m:
        talla, nombre = m.group(1), nombre[:m.start()]
    m = re.search(r"\(([^()]*?),?\s*\bOS\)\s*$", nombre, re.I)
    if m:
        talla = talla or "Única"
        resto = m.group(1).strip(" ,")
        nombre = nombre[:m.start()].strip() + (f" ({resto})" if resto else "")
    return nombre.strip(" ,"), talla


def categoria(nombre):
    n = norm(nombre)
    for cat, patron in CATEGORIAS:
        if re.search(patron, n):
            return cat
    return "Otros"


def fotos_de(codigo, pid):
    if not IMG.is_dir():
        return []
    claves = [k for k in (codigo, pid) if k]
    encontradas = []
    for f in IMG.iterdir():
        if f.suffix.lower() not in EXT_FOTOS:
            continue
        base = f.stem
        for k in claves:
            if base == k or re.fullmatch(re.escape(k) + r"[-_ ]\d+", base):
                encontradas.append(f)
                break

    def orden(f):
        m = re.search(r"[-_ ](\d+)$", f.stem)
        return int(m.group(1)) if m else 0
    return [f"img/{f.name}" for f in sorted(encontradas, key=orden)]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("excel", help="archivo .xlsx con la hoja Facturas")
    ap.add_argument("--reset", action="store_true",
                    help="no conservar ediciones de products.json; regenerar todo")
    args = ap.parse_args()

    wb = load_workbook(args.excel, data_only=True, read_only=True)
    if SHEET not in wb.sheetnames:
        sys.exit(f'El Excel no tiene la hoja "{SHEET}". Hojas: {", ".join(wb.sheetnames)}')
    ws = wb[SHEET]
    fila_enc, cols = buscar_encabezado(ws)

    def tomar(fila, campo):
        i = cols.get(campo)
        return fila[i] if i is not None and i < len(fila) else None

    leidos, ignoradas = {}, 0
    for fila in ws.iter_rows(min_row=fila_enc + 1, values_only=True):
        articulo = str(tomar(fila, "articulo") or "").strip()
        marca = str(tomar(fila, "marca") or "").strip()
        codigo = codigo_str(tomar(fila, "codigo"))
        precio = numero(tomar(fila, "precio"))
        cant = numero(tomar(fila, "cantidad")) if "cantidad" in cols else 1
        texto = " ".join([articulo, marca, codigo])
        if not articulo or ES_RESUMEN.search(texto) or not precio or precio <= 0 or cant is None:
            if any(v not in (None, "") for v in (articulo, marca, codigo)):
                ignoradas += 1
            continue
        clave = codigo or norm(marca + " " + articulo)
        p = leidos.get(clave)
        precio_final = int(math.ceil(precio / REDONDEO) * REDONDEO)
        if p:  # mismo código en varias facturas: se suman unidades
            p["unidades"] += int(cant)
            p["precio"] = max(p["precio"], precio_final)
        else:
            leidos[clave] = {"marca": "Otras marcas" if norm(marca) in SIN_MARCA else marca, "articulo": articulo,
                             "codigo": codigo, "unidades": int(cant), "precio": precio_final}

    previos = {}
    if OUT.exists() and not args.reset:
        for p in json.loads(OUT.read_text(encoding="utf-8")):
            previos[p.get("codigo") or p["id"]] = p

    usados = {p["id"] for p in previos.values()}
    sig = max([int(i[1:]) for i in usados if re.fullmatch(r"p\d+", i)] or [0]) + 1
    vendidos = json.loads(VENDIDOS.read_text(encoding="utf-8")) if VENDIDOS.exists() else {}
    compras = {}
    productos, nuevos = [], 0
    for clave, r in leidos.items():
        prev = previos.get(r["codigo"] or clave)
        if prev:
            p = {k: prev.get(k) for k in CAMPOS}
        else:
            nombre, talla = separar_talla(r["articulo"])
            pid = f"p{sig:03d}"
            sig += 1
            nuevos += 1
            p = {"id": pid, "marca": r["marca"], "nombre": nombre,
                 "categoria": categoria(r["articulo"]), "talla": talla,
                 "estado": "Por llegar", "fotos": []}
        p["codigo"] = r["codigo"]
        compras[p["id"]] = r["unidades"]
        p["unidades"] = max(0, r["unidades"] - int(vendidos.get(p["id"], 0)))
        p["precio"] = r["precio"]
        if p.get("estado") not in ("Disponible", "Por llegar"):
            p["estado"] = "Por llegar"
        en_disco = fotos_de(p["codigo"], p["id"])
        anteriores = [f for f in (p.get("fotos") or []) if (ROOT / f.lstrip("/")).exists()]
        p["fotos"] = anteriores + [f for f in en_disco if f not in anteriores]
        productos.append({k: p.get(k, "") for k in CAMPOS})

    productos.sort(key=lambda p: int(p["id"][1:]) if re.fullmatch(r"p\d+", p["id"]) else 10**9)
    OUT.write_text(json.dumps(productos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    COMPRAS.write_text(json.dumps(compras, indent=1, sort_keys=True) + "\n", encoding="utf-8")

    visibles = sum(1 for p in productos if p["unidades"] > 0)
    con_foto = sum(1 for p in productos if p["fotos"])
    print(f"Listo: {len(productos)} productos en products.json "
          f"({visibles} con unidades, {nuevos} nuevos, {con_foto} con foto). "
          f"Filas ignoradas (totales, resumen o sin precio): {ignoradas}.")
    fuera = [p for c, p in previos.items() if c not in {(x["codigo"] or x["id"]) for x in productos}]
    if fuera:
        print(f"Aviso: {len(fuera)} productos que estaban antes ya no aparecen en el Excel y se quitaron.")


if __name__ == "__main__":
    main()
