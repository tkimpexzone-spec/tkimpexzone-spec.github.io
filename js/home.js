import { supabase, supabaseReady } from "./supabase.js";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function loadHome(){
 if(!supabaseReady||!supabase)return;
 const hero=document.querySelector(".home-hero");
 const {data:banners}=await supabase.from("banners").select("heading,subheading,image_url,button_text,button_link,division_id,sort_order").eq("is_published",true).order("sort_order");
 const heroBanner=(banners||[]).find(b=>!b.division_id&&b.image_url)||(banners||[]).find(b=>b.image_url);
 if(heroBanner&&hero){
   if(heroBanner.image_url)hero.style.backgroundImage=`linear-gradient(110deg,rgba(18,28,24,.88),rgba(18,28,24,.48)),url("${heroBanner.image_url.replace(/"/g,"%22")}")`;
   if(heroBanner.heading)hero.querySelector("h1").textContent=heroBanner.heading;
   if(heroBanner.subheading)hero.querySelector("p:not(.eyebrow)").textContent=heroBanner.subheading;
   const cta=hero.querySelector(".home-actions a");
   if(cta&&heroBanner.button_text)cta.textContent=heroBanner.button_text+" ↗";
   if(cta&&heroBanner.button_link)cta.href=heroBanner.button_link;
 }
 const {data:divisions}=await supabase.from("divisions").select("id,name").order("name");
 const divisionGrid=document.querySelector(".division-grid");
 if(divisions?.length&&divisionGrid){
   divisionGrid.innerHTML=divisions.map((d,i)=>{
     const b=(banners||[]).find(x=>x.division_id===d.id&&x.image_url);
     const image=b?.image_url;
     return `<article class="division-card" ${image?`style="background:linear-gradient(0deg,rgba(15,25,20,.85),rgba(15,25,20,.18)),url('${esc(image)}') center/cover;color:white"`:""}>
       <div><p class="eyebrow">${String(i+1).padStart(2,"0")} / ${esc(d.name.toUpperCase())}</p><h3>${esc(d.name)}</h3><p>Explore products and sourcing information from our ${esc(d.name)} division.</p></div>
       <a href="products.html?division=${encodeURIComponent(d.id)}" ${image?'style="color:white"':""}>Explore this division ↗</a></article>`;
   }).join("");
 }
 const main=document.querySelector("main");
 const existing=document.getElementById("featuredProducts");
 if(!existing&&main){
   const section=document.createElement("section");
   section.className="container section-pad";
   section.id="featuredProducts";
   section.innerHTML='<p class="eyebrow">SELECTED PRODUCTS</p><h2>Featured products</h2><div class="product-grid" id="homeProductGrid"><p>Loading featured products…</p></div>';
   const process=main.querySelector(".home-process");
   main.insertBefore(section,process||main.lastElementChild);
 }
 const {data:featured,error}=await supabase.from("products").select("id,name,slug,short_description,cover_image_url,divisions(name)").eq("is_published",true).eq("is_featured",true).order("sort_order").limit(6);
 const grid=document.getElementById("homeProductGrid");
 if(grid){
   if(error||!featured?.length){grid.innerHTML='<p>Explore our complete product range.</p>';}
   else grid.innerHTML=featured.map(p=>`<article class="product-card"><a class="product-card-image" href="product.html?slug=${encodeURIComponent(p.slug)}">${p.cover_image_url?`<img src="${esc(p.cover_image_url)}" alt="${esc(p.name)}" loading="lazy">`:'<span class="image-placeholder">TK IMPEX ZONE</span>'}</a><div class="product-card-content"><p class="eyebrow">${esc(p.divisions?.name||"PRODUCT")}</p><h3><a href="product.html?slug=${encodeURIComponent(p.slug)}">${esc(p.name)}</a></h3><p>${esc(p.short_description||"Contact us for details.")}</p><a href="product.html?slug=${encodeURIComponent(p.slug)}">View details ↗</a></div></article>`).join("");
 }
}
loadHome();
