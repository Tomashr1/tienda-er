#!/usr/bin/env python3
"""
Sincroniza la tienda con el artefacto "Inventario de ropa".

Entrada:
  --docs ARCHIVO   la colección "productos" del inventario, una línea JSON por
                   documento: {"id": "p004", "data": {...}}
  --fotos CARPETA  (opcional) fotos descargadas del inventario, cada una con el
                   nombre de su asset: <opaque_id>.jpg (o .png / .webp)
  --pendientes     solo imprime los ids de fotos que faltan por descargar

Qué toma del inventario (nada más):
  vendidos, recibidos  -> unidades = compradas - vendidas; estado Disponible si
                          hay unidades en mano sin vender, si no "Por llegar"
  nombre, talla, categoria  -> se copian si están puestos
  fotos, portada       -> se copian a img/ y van primero en la galería

Nunca copia costos, precios de compra, ganancias, clientes, cuotas ni notas.
Las cantidades compradas están en scripts/compras.json (las escribe
build-products.py). Lo vendido queda en scripts/vendidos.json para que
build-products.py no lo deshaga al volver a leer el Excel.
"""
import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS = ROOT / "products.json"
COMPRAS = ROOT / "scripts" / "compras.json"
VENDIDOS = ROOT / "scripts" / "vendidos.json"
IMG = ROOT / "img"
CATEGORIAS = ["Bolsos", "Gafas", "Perfumes", "Relojes", "Zapatos", "Chaquetas y abrigos",
              "Buzos y sacos", "Polos y camisas", "Camisetas", "Jeans y pantalones", "Vestidos",
              "Medias y ropa interior", "Otros"]
EXT = (".jpg", ".jpeg", ".png", ".webp")


def entero(v, defecto=0):
    try:
        return max(0, int(float(v)))
    except (TypeError, ValueError):
        return defecto


def texto(v, largo=120):
    if not isinstance(v, str):
        return ""
    return re.sub(r"\s+", " ", v).strip()[:largo]


def nombre_foto(pid, asset_id):
    return f"inv-{pid}-{hashlib.sha1(asset_id.encode()).hexdigest()[:10]}.jpg"


def leer_docs(ruta):
    docs = {}
    for linea in Path(ruta).read_text(encoding="utf-8").splitlines():
        linea = linea.strip()
        if not linea:
            continue
        o = json.loads(linea)
        if isinstance(o.get("data"), dict) and re.fullmatch(r"p\d+", str(o.get("id", ""))):
            docs[o["id"]] = o["data"]
    return docs


def fotos_ordenadas(d):
    fs = [f for f in (d.get("fotos") or []) if isinstance(f, str) and f]
    port = d.get("portada")
    if port in fs:
        fs.remove(port)
        fs.insert(0, port)
    return fs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--docs", required=True)
    ap.add_argument("--fotos", default="")
    ap.add_argument("--pendientes", action="store_true")
    a = ap.parse_args()

    productos = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    docs = leer_docs(a.docs)
    if not COMPRAS.exists():
        sys.exit("Falta scripts/compras.json (cantidades compradas).")
    compras = json.loads(COMPRAS.read_text(encoding="utf-8"))
    descargas = Path(a.fotos) if a.fotos else None

    if a.pendientes:
        faltan = []
        for p in productos:
            for aid in fotos_ordenadas(docs.get(p["id"], {})):
                if not (IMG / nombre_foto(p["id"], aid)).exists():
                    faltan.append(aid)
        print("\n".join(faltan))
        return

    cambios, vendidos, sin_descargar = [], {}, []
    usadas = set()
    for p in productos:
        pid, d = p["id"], docs.get(p["id"], {})
        antes = json.dumps(p, ensure_ascii=False, sort_keys=True)
        comprado = entero(compras.get(pid), p["unidades"])
        v = min(entero(d.get("vendidos")), comprado)
        if v:
            vendidos[pid] = v
        p["unidades"] = comprado - v
        if "recibidos" in d or "vendidos" in d:
            en_mano = min(entero(d.get("recibidos")), comprado) - v
            p["estado"] = "Disponible" if en_mano > 0 else "Por llegar"
        if texto(d.get("nombre")):
            p["nombre"] = texto(d.get("nombre"))
        if "talla" in d and isinstance(d.get("talla"), str):
            p["talla"] = texto(d.get("talla"), 20)
        if d.get("categoria") in CATEGORIAS:
            p["categoria"] = d["categoria"]

        inv = []
        for aid in fotos_ordenadas(d):
            destino = IMG / nombre_foto(pid, aid)
            if not destino.exists() and descargas:
                origen = next((descargas / (aid + e) for e in EXT if (descargas / (aid + e)).exists()), None)
                if origen:
                    destino.write_bytes(origen.read_bytes())
            if destino.exists():
                inv.append(f"img/{destino.name}")
                usadas.add(destino.name)
            else:
                sin_descargar.append(aid)
        propias = [f for f in p.get("fotos", []) if not Path(f).name.startswith("inv-")]
        p["fotos"] = inv + propias
        if json.dumps(p, ensure_ascii=False, sort_keys=True) != antes:
            cambios.append(f'{pid} {p["nombre"][:40]}: {p["unidades"]} und., {p["estado"]}, {len(p["fotos"])} fotos')

    borradas = [f.name for f in IMG.glob("inv-*") if f.name not in usadas]
    for n in borradas:
        (IMG / n).unlink()

    PRODUCTS.write_text(json.dumps(productos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    VENDIDOS.write_text(json.dumps(vendidos, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")

    print(f"Productos cambiados: {len(cambios)}")
    for c in cambios:
        print("  " + c)
    print(f"Vendidas en total: {sum(vendidos.values())} · visibles en la tienda: {sum(1 for p in productos if p['unidades'] > 0)}")
    if borradas:
        print(f"Fotos quitadas (borradas en el inventario): {len(borradas)}")
    if sin_descargar:
        print(f"AVISO: {len(sin_descargar)} fotos sin descargar: " + ", ".join(sin_descargar))


if __name__ == "__main__":
    main()
