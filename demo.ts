export type Sources = Record<string, string>;
const api = {
  "main.py": `from fastapi import FastAPI
from routes.orders import router
from routes.products import catalog

app = FastAPI(title="Market")
app.include_router(router)
app.include_router(catalog)`,
  "routes/orders.py": `from fastapi import APIRouter
from services.checkout import checkout
from models import Order

router = APIRouter()

@router.post("/orders")
def create(order: Order):
    return checkout(order)`,
  "routes/products.py": `from fastapi import APIRouter
from store import inventory

catalog = APIRouter()

@catalog.get("/products")
def products():
    return list(inventory.values())`,
  "models.py": `from pydantic import BaseModel

class Product(BaseModel):
    name: str
    price: int

class Order(BaseModel):
    sku: str
    quantity: int

    def valid(self):
        return self.quantity > 0 and bool(self.sku)`,
  "store.py": `from models import Product

inventory = {"cup": Product(name="Cup", price=800)}`,
  "services/checkout.py": `from models import Order
from store import inventory
from services.pricing import total
from services.mail import receipt

def checkout(order: Order):
    if not order.valid():
        raise ValueError("Invalid quantity")
    product = inventory[order.sku]
    amount = total(product.price, order.quantity)
    return receipt(amount)`,
  "services/pricing.py": `from services import discounts

def total(price, count):
    subtotal = price * count
    return subtotal - discounts.bulk(subtotal, count)

def round_price(value):
    return round(value)`,
  "services/discounts.py": `import services.pricing as pricing

def bulk(value, count):
    # Volume discounts in cents
    if count >= 50:
        return pricing.round_price(value * .2)
    if count >= 10:
        return pricing.round_price(value * .1)
    return 0`,
  "services/mail.py": `from .pricing import round_price

def receipt(amount):
    return {"charged": round_price(amount)}`,
};
const ui = {
  "main.tsx": `import { createRoot } from 'react-dom/client'
import { App } from './App'
createRoot(document.getElementById('root')!).render(<App />)`,
  "App.tsx": `import { Grid } from './components/Grid'
import { useProducts } from './hooks/useProducts'
export function App(){
  const products = useProducts()
  return <main><h1>Market</h1><Grid items={products}/></main>
}`,
  "components/Grid.tsx": `import { Card } from './Card'
import type { Product } from '../api'
export const Grid = ({items}: {items: Product[]}) =>
  <section>{items.map(item => <Card key={item.name} item={item}/>)}</section>`,
  "components/Card.tsx": `import type { Product } from '../api'
import { currency } from '../format'
export function Card({item}: {item: Product}){
  return <article>{item.name} · {currency(item.price)}</article>
}`,
  "hooks/useProducts.ts": `import { useEffect, useState } from 'react'
import { list, Product } from '../api'
export function useProducts(){
  const [items,set] = useState<Product[]>([])
  useEffect(()=>{ list().then(set) },[])
  return items
}`,
  "api/index.ts": `import { normalize } from '../format'
export interface Product { name:string; price:number }
export async function list(): Promise<Product[]> {
  const result = await fetch('/products')
  return normalize(await result.json())
}`,
  "format.ts": `import type { Product } from './api'
export const currency = (amount:number) => '$'+(amount/100).toFixed(2)
export function normalize(items: Product[]){
  return items.filter(item => item.price >= 0)
}`,
};
export const demos: Record<string, Sources> = {
  "Market API": api,
  Storefront: ui,
  "Market Stack": {
    ...api,
    ...Object.fromEntries(Object.entries(ui).map(([k, v]) => ["web/" + k, v])),
  },
};
