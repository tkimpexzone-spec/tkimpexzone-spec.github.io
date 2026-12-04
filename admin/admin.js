import { supabase, supabaseReady } from "../js/supabase.js";
const $=id=>document.getElementById(id);
let currentUser=null, editorType=null, editingId=null;
const say=(t)=>$("adminMessage").textContent=t;
const slugify=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function field(label,name,value="",type="text",full=false,extra=""){return `<label class="${full?"full":""}">${label}${type==="textarea"?`<textarea name="${name}" ${extra}>${value??""}</textarea>`:`<input name="${name}" type="${type}" value="${String(value??"").replace(/"/g,"&quot;")}" ${extra}>`}</label>`}
function selectField(label,name,options,value,full=false){return `<label class="${full?"full":""}">${label}<select name="${name}">${options.map(o=>`<option value="${o.value}" ${o.value===value?"selected":""}>${o.label}</option>`).join("")}</select></label>`}
async function ensureAdmin(){
 if(!supabaseReady || !supabase){
   $("loginMessage").textContent="Supabase is not configured. Check js/config.js.";
   return;
 }
 const {data:{session},error}=await supabase.auth.getSession();
 if(error){
   $("loginMessage").textContent=error.message;
   return;
 }
 if(session){
   currentUser=session.user;
   await showApp();
 }
}

// Basic single-account login: no profiles table and no admin/editor role lookup.
// Supabase Auth confirms the email/password. Database access is separately limited
// by RLS policies to the one allowed user UUID in the supplied SQL setup.
async function showApp(){
 if(!currentUser){
   $("loginMessage").textContent="Please sign in to continue.";
   return;
 }
 $("loginView").hidden=true;
 $("appView").hidden=false;
 $("adminEmail").textContent=currentUser.email || "Signed in";
 await loadOverview();
}
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!supabaseReady || !supabase) {
    $("loginMessage").textContent =
      "Supabase is not configured. Please check js/config.js.";
    return;
  }

  const button = $("loginForm").querySelector('button[type="submit"]');

  try {
    button.disabled = true;
    $("loginMessage").textContent = "Signing in…";

    const f = new FormData(e.currentTarget);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: f.get("email").trim(),
      password: f.get("password")
    });

    if (error) throw error;

    currentUser = data.user;
    await showApp();

  } catch (error) {
    console.error("Admin login error:", error);
    $("loginMessage").textContent = error.message;

  } finally {
    button.disabled = false;
  }
});
$("logoutBtn").addEventListener("click",async()=>{await supabase.auth.signOut();location.reload();});
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
function switchTab(tab){document.querySelectorAll(".admin-tab").forEach(s=>s.hidden=s.id!==`tab-${tab}`);document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("selected",b.dataset.tab===tab));$("pageTitle").textContent=tab[0].toUpperCase()+tab.slice(1);say("");if(tab==="products")loadProducts();if(tab==="banners")loadBanners();if(tab==="enquiries")loadEnquiries();}
async function loadOverview(){const [p,b,e]=await Promise.all([supabase.from("products").select("id,is_published"),supabase.from("banners").select("id"),supabase.from("enquiries").select("id,status")]);$("statProducts").textContent=p.data?.length??"—";$("statPublished").textContent=p.data?.filter(x=>x.is_published).length??"—";$("statBanners").textContent=b.data?.length??"—";$("statEnquiries").textContent=e.data?.filter(x=>x.status==="new").length??"—";}
async function divisions(){const {data}=await supabase.from("divisions").select("id,name").order("name");return data||[]}
async function categories(){const {data}=await supabase.from("categories").select("id,name,division_id").order("name");return data||[]}
function table(headers,rows){return `<table class="admin-table"><thead><tr>${headers.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${rows||'<tr><td colspan="6">No records yet.</td></tr>'}</tbody></table>`}
async function loadProducts(){const {data,error}=await supabase.from("products").select("id,name,slug,is_published,is_featured,divisions(name)").order("created_at",{ascending:false});if(error){say(error.message);return;}$("productsTable").innerHTML=table(["PRODUCT","DIVISION","SLUG","STATUS","ACTIONS"],(data||[]).map(p=>`<tr><td>${p.name}</td><td>${p.divisions?.name||"—"}</td><td>${p.slug}</td><td><span class="status-pill">${p.is_published?"Published":"Draft"}</span></td><td><button data-edit-product="${p.id}">Edit</button><button data-toggle-product="${p.id}" data-published="${p.is_published}">${p.is_published?"Unpublish":"Publish"}</button><button data-delete-product="${p.id}">Delete</button></td></tr>`).join(""));$("productsTable").querySelectorAll("[data-edit-product]").forEach(b=>b.onclick=()=>editProduct(b.dataset.editProduct));$("productsTable").querySelectorAll("[data-toggle-product]").forEach(b=>b.onclick=()=>togglePublish("products",b.dataset.toggleProduct,b.dataset.published==="true",loadProducts));$("productsTable").querySelectorAll("[data-delete-product]").forEach(b=>b.onclick=()=>deleteRecord("products",b.dataset.deleteProduct,loadProducts));}
async function editProduct(id=null){
 editorType="product";editingId=id;
 const [ds,cs]=await Promise.all([divisions(),categories()]);
 let p={};
 if(id){
   const r=await supabase.from("products").select("*").eq("id",id).single();
   if(r.error)throw r.error;
   p=r.data||{};
 }
 const dOpts=ds.map(x=>({value:x.id,label:x.name}));
 const cOpts=cs.map(x=>({value:x.id,label:x.name}));
 $("editorTitle").textContent=id?"Edit product":"Add product";
 $("editorFields").innerHTML=
   selectField("Business division *","division_id",[{value:"",label:"Select division"},...dOpts],p.division_id||"",false)+
   selectField("Product category","category_id",[{value:"",label:"Select category"},...cOpts],p.category_id||"",false)+
   field("Product name *","name",p.name||"","text",false,"required")+
   field("URL slug (auto-generated if blank)","slug",p.slug||"")+
   field("Short product summary","short_description",p.short_description||"","text",true)+
   field("Full product description","description",p.description||"","textarea",true)+
   field("Country / place of origin","origin",p.origin||"")+
   field("Available grades / varieties","grades",p.grades||"")+
   field("Packaging options","packaging",p.packaging||"")+
   field("Product specifications (JSON)","specifications",JSON.stringify(p.specifications||{},null,2),"textarea",true,'placeholder=\'{"Grade":"A","Moisture":"14% max","Packaging":"25 kg / 50 kg"}\'')+
   field("Cover image (main product image)","cover_file","","file",true,"accept=image/*")+
   field("Additional product images (select multiple)","gallery_files","","file",true,"multiple accept=image/*")+
   field("Sort order (lower appears first)","sort_order",p.sort_order??0,"number")+
   field("SEO title","seo_title",p.seo_title||"","text",true)+
   field("SEO description","seo_description",p.seo_description||"","textarea",true)+
   `<label><input type="checkbox" name="is_featured" ${p.is_featured?"checked":""}> Show as featured on homepage</label>`+
   `<label><input type="checkbox" name="is_published" ${p.is_published?"checked":""}> Publish on public website</label>`;
 $("editorMessage").textContent="Choose a division first. Upload one cover image and any number of additional gallery images. Published products appear on the public catalogue; featured products can appear on the homepage.";
 const dSel=$("editorFields").querySelector('[name=division_id]'),cSel=$("editorFields").querySelector('[name=category_id]');
 const fillCats=()=>{cSel.innerHTML='<option value="">Select category</option>'+cs.filter(c=>c.division_id===dSel.value).map(c=>`<option value="${c.id}" ${c.id===p.category_id?"selected":""}>${c.name}</option>`).join("");};
 dSel.addEventListener("change",fillCats);fillCats();
 openModal();
}
async function loadBanners(){const {data,error}=await supabase.from("banners").select("id,heading,division_id,is_published,sort_order,divisions(name)").order("sort_order");if(error){say(error.message);return;}$("bannersTable").innerHTML=table(["HEADING","DIVISION","ORDER","STATUS","ACTIONS"],(data||[]).map(b=>`<tr><td>${b.heading}</td><td>${b.divisions?.name||"All site"}</td><td>${b.sort_order}</td><td><span class="status-pill">${b.is_published?"Published":"Draft"}</span></td><td><button data-edit-banner="${b.id}">Edit</button><button data-toggle-banner="${b.id}" data-published="${b.is_published}">${b.is_published?"Unpublish":"Publish"}</button><button data-delete-banner="${b.id}">Delete</button></td></tr>`).join(""));$("bannersTable").querySelectorAll("[data-edit-banner]").forEach(b=>b.onclick=()=>editBanner(b.dataset.editBanner));$("bannersTable").querySelectorAll("[data-toggle-banner]").forEach(b=>b.onclick=()=>togglePublish("banners",b.dataset.toggleBanner,b.dataset.published==="true",loadBanners));$("bannersTable").querySelectorAll("[data-delete-banner]").forEach(b=>b.onclick=()=>deleteRecord("banners",b.dataset.deleteBanner,loadBanners));}
async function editBanner(id=null){editorType="banner";editingId=id;const ds=await divisions();let b={};if(id)b=(await supabase.from("banners").select("*").eq("id",id).single()).data||{};$("editorTitle").textContent=id?"Edit banner":"Add banner";$("editorFields").innerHTML=field("Heading","heading",b.heading||"")+field("Subheading","subheading",b.subheading||"","textarea",true)+selectField("Division (optional)","division_id",[{value:"",label:"All site / homepage"},...ds.map(x=>({value:x.id,label:x.name}))],b.division_id||"")+field("Image URL","image_url",b.image_url||"","url",true)+field("Upload image","banner_file","","file",true,"accept=image/*")+field("Button text","button_text",b.button_text||"Explore products")+field("Button link","button_link",b.button_link||"products.html")+field("Sort order","sort_order",b.sort_order??0,"number")+`<label><input type="checkbox" name="is_published" ${b.is_published?"checked":""}> Published</label>`;$("editorMessage").textContent="Upload a banner image or paste an image URL. The first published banner by sort order is used as the homepage hero.";openModal();}
function openModal(){$("editorModal").hidden=false;}function closeModal(){$("editorModal").hidden=true;$("editorForm").reset();}$("closeModal").onclick=closeModal;$("cancelModal").onclick=closeModal;
async function uploadFile(file,bucket){const safe=file.name.toLowerCase().replace(/[^a-z0-9.-]+/g,"-");const path=`${Date.now()}-${crypto.randomUUID()}-${safe}`;const {error}=await supabase.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;}
$("editorForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,fd=new FormData(f),v=Object.fromEntries(fd.entries());$("editorMessage").textContent="Saving…";try{
 if(editorType==="product"){
  if(!v.division_id)throw new Error("Please select a business division.");
  const payload={name:v.name.trim(),slug:v.slug||slugify(v.name),division_id:v.division_id,category_id:v.category_id||null,short_description:v.short_description||"",description:v.description||"",origin:v.origin||"",grades:v.grades||"",packaging:v.packaging||"",seo_title:v.seo_title||"",seo_description:v.seo_description||"",sort_order:Number(v.sort_order||0),is_featured:f.elements.is_featured.checked,is_published:f.elements.is_published.checked};
  try{payload.specifications=JSON.parse(v.specifications||"{}");}catch{throw new Error("Specifications must be valid JSON. Example: {\"Grade\":\"A\",\"Packaging\":\"25 kg\"}");}
  if(!payload.specifications || Array.isArray(payload.specifications) || typeof payload.specifications!=="object")throw new Error("Specifications must be a JSON object of name/value pairs.");
  let id=editingId;
  if(id){const {error}=await supabase.from("products").update(payload).eq("id",id);if(error)throw error;}
  else{const {data,error}=await supabase.from("products").insert(payload).select("id").single();if(error)throw error;id=data.id;}
  const coverFile=f.elements.cover_file.files[0];
  if(coverFile){
    const cover=await uploadFile(coverFile,"product-images");
    const {error}=await supabase.from("products").update({cover_image_url:cover}).eq("id",id);
    if(error)throw error;
    const {error:imageError}=await supabase.from("product_images").insert({product_id:id,image_url:cover,alt_text:v.name,sort_order:0});
    if(imageError)throw imageError;
  }
  const gallery=[...f.elements.gallery_files.files];
  for(let i=0;i<gallery.length;i++){
    const url=await uploadFile(gallery[i],"product-images");
    const {error}=await supabase.from("product_images").insert({product_id:id,image_url:url,alt_text:v.name,sort_order:i+1});
    if(error)throw error;
  }
  await loadProducts();
 }else{
  const payload={heading:v.heading,subheading:v.subheading,division_id:v.division_id||null,image_url:v.image_url||null,button_text:v.button_text,button_link:v.button_link,sort_order:Number(v.sort_order||0),is_published:f.elements.is_published.checked};
  const file=f.elements.banner_file.files[0];if(file)payload.image_url=await uploadFile(file,"website-banners");
  const r=editingId?await supabase.from("banners").update(payload).eq("id",editingId):await supabase.from("banners").insert(payload);if(r.error)throw r.error;await loadBanners();
 }
 closeModal();say("Saved successfully.");
 }catch(err){$("editorMessage").textContent=err.message;console.error(err);}});
async function togglePublish(table,id,published,reload){const {error}=await supabase.from(table).update({is_published:!published}).eq("id",id);if(error)say(error.message);else{say("Publication status updated.");await reload();await loadOverview();}}
async function deleteRecord(table,id,reload){if(!confirm("Delete this record? This cannot be undone."))return;const {error}=await supabase.from(table).delete().eq("id",id);if(error)say(error.message);else{say("Record deleted.");await reload();await loadOverview();}}
$("addProductBtn").onclick=()=>editProduct();$("addBannerBtn").onclick=()=>editBanner();
async function loadEnquiries(){const {data,error}=await supabase.from("enquiries").select("*").order("created_at",{ascending:false}).limit(200);if(error){say(error.message);return;}$("enquiriesTable").innerHTML=table(["DATE","BUYER","CONTACT","PRODUCT / MESSAGE","STATUS"],(data||[]).map(x=>`<tr><td>${new Date(x.created_at).toLocaleDateString()}</td><td>${x.name}<br>${x.company_name||""}<br>${x.country||""}</td><td>${x.email}<br>${x.phone}</td><td>${x.product_name||""}<br>${x.message||""}</td><td><select data-enquiry-status="${x.id}">${["new","contacted","quotation_sent","converted","closed"].map(s=>`<option value="${s}" ${x.status===s?"selected":""}>${s.replace("_"," ")}</option>`).join("")}</select></td></tr>`).join(""));$("enquiriesTable").querySelectorAll("[data-enquiry-status]").forEach(s=>s.onchange=async()=>{const {error}=await supabase.from("enquiries").update({status:s.value}).eq("id",s.dataset.enquiryStatus);say(error?.message||"Enquiry status updated.");await loadOverview();});}
if(supabaseReady && supabase){
 ensureAdmin();
 supabase.auth.onAuthStateChange((event,session)=>{
   if(event==="SIGNED_OUT"){
     currentUser=null;
     $("appView").hidden=true;
     $("loginView").hidden=false;
   }else if(session && (!currentUser || currentUser.id!==session.user.id)){
     currentUser=session.user;
     showApp();
   }
 });
}else{
 $("loginMessage").textContent="Configure js/config.js before using the admin dashboard.";
}
