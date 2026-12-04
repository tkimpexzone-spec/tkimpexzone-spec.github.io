import { supabase, supabaseReady } from "./supabase.js";
const list=document.getElementById("productList");
const filter=document.getElementById("divisionFilter");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function card(p){
 const image=p.cover_image_url||p.product_images?.[0]?.image_url||"";
 return `<article class="product-card">
  <a class="product-card-image" href="product.html?slug=${encodeURIComponent(p.slug)}">${image?`<img src="${esc(image)}" alt="${esc(p.name)}" loading="lazy">`:`<span class="image-placeholder">TK IMPEX ZONE</span>`}</a>
  <div class="product-card-content"><p class="eyebrow">${esc(p.divisions?.name||"PRODUCT")}</p>
  <h3><a href="product.html?slug=${encodeURIComponent(p.slug)}">${esc(p.name)}</a></h3>
  <p>${esc(p.short_description||"Contact us for product specifications and availability.")}</p>
  <a href="product.html?slug=${encodeURIComponent(p.slug)}">View product details ↗</a></div></article>`;
}
async function load(){
 if(!supabaseReady||!supabase){list.innerHTML="<p>Catalogue is temporarily unavailable. Please contact our team.</p>";return;}
 list.innerHTML="<p>Loading products…</p>";
 let q=supabase.from("products").select("id,name,slug,short_description,cover_image_url,division_id,divisions(name)").eq("is_published",true).order("sort_order").order("name");
 if(filter?.value)q=q.eq("division_id",filter.value);
 const {data,error}=await q;
 if(error){console.error(error);list.innerHTML="<p>Unable to load products right now. Please contact us.</p>";return;}
 if(!data?.length){list.innerHTML="<p>No products are listed in this division yet. Please contact us for availability.</p>";return;}
 const ids=data.map(p=>p.id);
 const {data:images}=await supabase.from("product_images").select("product_id,image_url,alt_text,sort_order").in("product_id",ids).order("sort_order");
 const byId={};(images||[]).forEach(im=>(byId[im.product_id]??=[]).push(im));
 data.forEach(p=>p.product_images=byId[p.id]||[]);
 if(filter?.value){list.innerHTML=data.map(card).join("");return;}
 const groups={};data.forEach(p=>(groups[p.divisions?.name||"Other"]??=[]).push(p));
 list.innerHTML=Object.entries(groups).sort((a,b)=>a[0].localeCompare(b[0])).map(([name,items])=>`<h3 class="division-title">${esc(name)} <span>${items.length} product${items.length===1?"":"s"}</span></h3>`+items.map(card).join("")).join("");
}
async function initFilter(){
 if(!filter||!supabaseReady||!supabase)return;
 const selected=new URLSearchParams(location.search).get("division")||"";
 const {data}=await supabase.from("divisions").select("id,name").order("name");
 if(data?.length){
   filter.innerHTML='<option value="">All divisions</option>'+data.map(d=>`<option value="${esc(d.id)}">${esc(d.name)}</option>`).join("");
   filter.value=selected;
 }
}
filter?.addEventListener("change",()=>{
 const url=new URL(location.href);
 if(filter.value)url.searchParams.set("division",filter.value);else url.searchParams.delete("division");
 history.replaceState({}, "", url);
 load();
});
await initFilter();
load();
