import { supabase, supabaseReady } from "./supabase.js";
const host=document.getElementById("productDetail");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load(){
 const slug=new URLSearchParams(location.search).get("slug");
 if(!supabaseReady||!supabase){host.innerHTML='<div class="container section-pad">Product information is unavailable. Please contact us.</div>';return;}
 if(!slug){host.innerHTML='<div class="container section-pad">Product not found. <a href="products.html">Browse products</a>.</div>';return;}
 const {data:p,error}=await supabase.from("products").select("*,divisions(name),categories(name)").eq("slug",slug).eq("is_published",true).maybeSingle();
 if(error||!p){host.innerHTML='<div class="container section-pad">This product is unavailable. <a href="products.html">Browse products</a>.</div>';return;}
 const {data:images}=await supabase.from("product_images").select("image_url,alt_text,sort_order").eq("product_id",p.id).order("sort_order");
 const gallery=images||[];
 const main=p.cover_image_url||gallery[0]?.image_url||"";
 const specs=p.specifications&&typeof p.specifications==="object"?Object.entries(p.specifications):[];
 document.title=`${p.seo_title||p.name} | TK Impex Zone`;
 const pics=[main,...gallery.map(x=>x.image_url)].filter((x,i,a)=>x&&a.indexOf(x)===i);
 host.innerHTML=`<section class="page-hero"><div class="container"><p class="eyebrow light">${esc(p.divisions?.name||"PRODUCT")}</p><h1>${esc(p.name)}</h1><p>${esc(p.short_description||"Product details and sourcing information")}</p></div></section>
 <section class="container section-pad product-detail-layout">
 <div class="product-detail-gallery">${pics.map((src,i)=>`<img src="${esc(src)}" alt="${esc(p.name)} ${i+1}" loading="${i?"lazy":"eager"}">`).join("")}</div>
 <div class="product-detail-copy"><p class="eyebrow">${esc(p.categories?.name||p.divisions?.name||"PRODUCT")}</p><h2>${esc(p.name)}</h2>
 <p>${esc(p.description||p.short_description||"Contact us for further product information.")}</p>
 ${p.origin?`<p><strong>Origin:</strong> ${esc(p.origin)}</p>`:""}
 ${p.grades?`<p><strong>Grades / varieties:</strong> ${esc(p.grades)}</p>`:""}
 ${p.packaging?`<p><strong>Packaging:</strong> ${esc(p.packaging)}</p>`:""}
 ${specs.length?`<h3>Specifications</h3><dl>${specs.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(typeof v==="object"?JSON.stringify(v):v)}</dd></div>`).join("")}</dl>`:""}
 <a class="button button-dark" href="contact.html?product=${encodeURIComponent(p.name)}">Enquire about this product ↗</a></div></section>`;
}
load();
