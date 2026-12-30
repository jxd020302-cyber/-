import {profile} from './munaige.mjs';
export const companyNav = [
  ['about','About MUNAIGE'], ['designs','Design gallery'], ['factory','Factory'], ['certifications','Certifications'], ['faq','Trade FAQ'],
];

const questions = [
  ['Can I order a showroom sample?', 'Choose a model and tell us whether you need a complete display door, a finish sample or a hardware detail. Include your showroom city so the quotation can separate the sample and its transport.'],
  ['What is the minimum order?', 'List your quantities against each model, including any sample. Ask for the minimum for that finish and quantity mix in the written quotation.'],
  ['Can you quote a custom opening?', 'Send the clear width and height, units and a front elevation if available. Mark whether you measured the masonry opening or an existing frame. Identify sidelights, a transom or an unequal pair on the drawing.'],
  ['How do I specify handing and hardware?', 'Mark the outside face, hinge side and swing direction on a plan. For a pair, identify the active leaf. Include a handle photo or hardware schedule if the lock and pull must match another opening.'],
  ['How is the production lead time confirmed?', 'Include your required site date. Ask for drawing approval, production completion and dispatch dates separately. Ocean transit, customs clearance and final delivery need their own allowance.'],
  ['How are payment terms agreed?', 'The written quotation is the place to confirm currency, deposit, balance and beneficiary details before ordering. This site accepts inquiries.'],
  ['What do you need to estimate freight?', 'Include the delivery city, country and preferred port. State if you need delivery to a port, warehouse or installation address. Ask for crate sizes and weights for the selected doors.'],
  ['How can I check the warranty and installation requirements?', 'List the climate exposure, wall construction and intended use. Request the warranty wording, fixing detail, threshold section and installation instructions for the agreed door assembly.'],
  ['Can I send a drawing or a compliance schedule?', 'The project form accepts a PDF, DWG or JPEG up to 8 MB. List the market, test standard, rating and project reference on the inquiry. You can also email project documents directly.'],
];

export function companyPages({workshop, whatsappBase, email, escapeHtml}) {
  const brand=profile(whatsappBase,email);
  const quote = '<a class="button button-primary" href="/project/">Request a project quote</a>';
  const shop = '<a class="button button-secondary" href="/series/">Explore all series →</a>';
  const section = (heading, text) => '<section><h2>'+heading+'</h2><p>'+text+'</p></section>';
  const contact = '<a href="mailto:'+escapeHtml(email)+'">'+escapeHtml(email)+'</a>';
  return [
    {slug:'designs',title:'MUNAIGE design gallery',intro:'Nine entrances, from sculpted wood grain to French-style glazing and flush panels.',image:'/assets/munaige/obsidian.webp',body:brand.designs+shop},
    {slug:'about', title:'About MUNAIGE', intro:'Entry doors for dealers, importers, builders and installers since 2013.',image:'/assets/munaige/factory.webp',body:brand.about+
      section('From a video to a door schedule','Each design has a model number. Use it to identify the same door across a video, the door series, a finish discussion and your project brief. Architectural visualizations show the intended setting. Workshop photos identify details visible on the actual product.')+
      section('For showrooms and building projects','A dealer can start with a single display model. For a residential or multi-opening project, save the shortlisted designs and enter quantities by model. Tell us the destination and whether the quote is for a sample, a wholesale order or a project-specific assembly.')+
      section('Speak to the sales team','Email '+contact+' with the model, opening schedule and delivery location. For supplier onboarding, identify the company registration, factory address or export documents your procurement team needs.')+shop},
    {slug:'factory',title:'Inside the MUNAIGE factory',intro:'Visit our workshop in Wuyi County, Zhejiang, or explore our production and packing videos below.',image:'/assets/munaige/factory.webp',body:brand.factory+workshop+
      section('Checking a door before dispatch','For an order inspection, include the model reference and drawing revision. Specify the evidence your team needs for frame dimensions, finish, glazing, handing, pull location and the closing action of the assembled door.')+
      section('Planning the crate and delivery','The packing footage shows wooden crating. For a particular order, ask for its packing list, crate measurements, gross weight and handling instructions before arranging freight.')+quote},
    {slug:'certifications',title:'Certifications and test documents',intro:'Match the evidence to the door assembly and the requirements of your project.',body:
      section('Identify the requirement','Give the delivery market, building use and the exact approval or standard on the tender. For a fire, weather or security requirement, include the rating, test method and the scheduled opening.')+
      section('Check what the document covers','Ask for the issuing body, report number, validity and scope, plus the tested leaf, frame, glazing and hardware. An approval for one assembly may cover only specific sizes or configurations.')+
      section('Request the document pack','Model-specific certification is subject to document review. Send the model reference and your compliance schedule to '+contact+' so the applicable documents can be checked before purchase.')+quote},
    {slug:'faq',title:'Trade FAQ',intro:'Answers for buyers preparing an entry door inquiry, from a first sample to a project shipment.',body:'<div class="trade-faq">'+questions.map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('')+'</div>'+quote}
  ];
}
