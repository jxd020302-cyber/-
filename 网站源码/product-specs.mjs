const designNotes = [
'Use the copper sweep as the focal point of a quiet stone surround. A straight approach lets the visitor read the changing spacing of the ridges before reaching the pull.',
'The semicircular transom carries the branching pattern above both leaves. Check the transom height against the lintel as well as the clear passage below it.',
'The two halves of the circular pull meet on the centre line when the doors close. Check that line from the street and from the interior approach.',
'Raking light gives the overlapping contours different shadow lengths. Ask for a detail photograph under side lighting when comparing the relief with another sample.',
'The difference in width between the main and side leaf affects how the crest reads from the approach. Mark the everyday entry leaf on the elevation.',
'The arched fanlight sets the upper limit of the assembly. Measure the spring line and the top of the arch separately when sending a drawing.',
'The round centrepiece draws the eye across the joint. Include a straight-on elevation so its height can be considered alongside the approach and pull.',
'The fine gold-tone engraving follows a large circle across both leaves. View the pair closed when matching the motif to surrounding stonework.',
'The narrow side light gives the horizontal bands a vertical edge. Show the location of adjacent glazing and the direction of daylight on the plan.',
'The single horizontal pull gives the face a strong horizontal axis. Indicate the finished floor level and preferred reach height on the elevation.',
'Four glazed areas repeat the vertical lines of the entrance. Measure the complete frame separately from the passage between the two opening leaves.',
'The gold-tone pull crosses a field of wave relief. Compare the ridges in daylight and side lighting before choosing the colour of the surrounding wall.',
'The paired fan pulls sit at the convergence of the bronze-tone ribs. Ask to see the main leaf in motion when reviewing hand clearance at the centre.',
'The diagonal seam separates two distinct surfaces. Align it with the drawing before deciding which edge takes the hinges and which face is visible on approach.',
'Rounded relief and reflective pulls meet near the middle. Check the reflections against the actual orientation of the entry and any light above the landing.',
'A stepped surround adds another outline around the two leaves. Show the finished wall return as well as the opening on the elevation.',
'The shallow arch changes the outline above the stained-glass details. Record the curve as well as the straight jamb heights when measuring the opening.',
'The charcoal plane beside a glazed panel is best seen with the door closed and partly open. Confirm which side faces the approach on your drawing.',
'The warm sunburst marks the centre of the rippled surface. Side lighting helps reveal how the two patterns meet around the pull.',
'The segmented crescent stands out against the dark field. Check its orientation against the approach so the curve remains legible from the chosen viewing angle.',
'The small star gives the recessed panels a shared centre. Review the closed pair from the driveway before selecting a frame finish.',
'The rounded square medallion interrupts a field of fine circles. Compare a close view of the centre with the complete elevation when matching adjacent finishes.',
'Curved bands cross the wood-look surface at different angles. An open-leaf view is particularly useful for checking where these lines end at the edge.',
'The carved arch needs room above the straight jambs. Include the soffit profile and return depth when asking for a drawing of the complete opening.',
'The rectangular centre pulls interrupt closely spaced sweeping lines. Check both the paired alignment and the grip clearance with one leaf open.',
'Branch-like bars divide the glazing into irregular areas. Review the pattern against the view into the house and the position of the centre pulls.',
'Horizontal grain meets a narrow clear sidelight. Include the sidelight width in the overall measurement and identify the required clear passage separately.',
'The tall grain lines make changes in alignment easy to see. Review the centre seam and the grain direction together on the proposed elevation.',
'The amber strip separates the dark face from a glazed edge. Ask for a sample photograph in the daylight conditions expected at the entrance.',
'The leaded-glass pattern and raised lower panels divide the elevation into distinct levels. Check those levels against nearby windows and panels.',
'The perforated inset is a narrow accent against a broad smooth surface. Request a close view if its spacing is important to the surrounding metalwork.',
'The long pulls follow the gold-tone borders. Review their height against the panel divisions and the level of the finished entrance landing.',
'The overlapping facets catch light differently across the face. Compare a front view and an oblique view to understand the transition at the pull.',
'The pale ring spans the centre of the pair. Check how the curved handles meet when closed and how they clear one another during opening.',
'The split fan pull follows the direction of the silver-tone lines. Mark the active leaf when reviewing the centre joint with the installer.',
'The curved profiles soften the rectangular lower panels. Review the panel heights next to the wall mouldings in a traditionally detailed entrance.',
'Branching grooves extend across both leaves. Show the complete opening on the elevation when judging how the pattern meets at the centre.',
'The stud grid continues into the upper panel. Include the height of that panel when comparing the design with the available structural opening.',
'The curved top follows the stone arch around it. A template of the arch is useful alongside the two straight jamb measurements.',
'Staggered rectangular blocks cast different shadows across the tall face. Review an oblique detail view when deciding where to place exterior wall lights.',
'The diamond glazing adds a fine pattern inside the larger blue frames. Check the proportions of the glass beside any adjacent windows.',
'The pale bands run across the wood-look faces. Review the alignment in the closed position and the change in appearance with both leaves open.',
'Silver-tone ribs spread outward from the lower portion of the face. Review the convergence beside the planned lighting position and threshold.',
'The sidelights form a narrow border around broad horizontal bands. Record the total opening and the required moving-leaf width as separate dimensions.',
'Three stepped squares set a strong vertical rhythm. A straight-on elevation is useful for checking their alignment with surrounding architectural joints.',
'The sage finish and arched upper profile work with a traditional surround. Record the arch shape before deciding how it meets the finished masonry.',
'The ring pull is a small warm accent within the jade contours. Request a close view when comparing grip clearance and the surrounding texture.',
'Pale veins cross the dark leaf between tall sidelights. Show the two fixed panes on the drawing so their width is included in the assembly.',
'The square lattice is particularly legible against the surrounding masonry. Review the open-leaf view to check the edge detail and sightline.',
'The centred hardware draws attention to the seam of the light wood-look pair. Compare the grain direction across both leaves in the closed position.'
];

const decisions = [
['Copper ridges and blue edge','ED-12','Take a finish sample to the entrance at the time the sun reaches the narrow blue edge. A warm lamp can bring the copper forward while leaving that edge in shade.'],
['Arched botanical grille','ED-26','Draw the transom as a separate zone above the pair. A blind, sign or low porch beam across that zone would cut the branch pattern short.'],
['Circular pull and arched glass','ED-11','Compare the two halves of the ring at hand height with the glass arch overhead. Show the latch edge on the drawing so the installer can identify the daily-use leaf.'],
['Light and dark contour lines','ED-25','Stand off the centre line to see how many contours remain legible beyond the long pulls. Specify a viewing direction for the finish photograph; a frontal flash flattens this pattern.'],
['Unequal leaves and raised crest','ED-36','Draw the crest over the wider leaf rather than centring it over the masonry opening. Measure the everyday passage with the narrow leaf in its usual closed position.'],
['Fanlight and narrow companion leaf','ED-24','Use the bottom of the fanlight as a separate datum. Where the porch ceiling slopes, check clearance above both ends of the arch before choosing a trim profile.'],
['Circular centrepiece and dark borders','ED-08','Align the halo with the approach, then inspect an open-leaf view. The central circle reads as one feature only when the leaves meet at their intended closing position.'],
['Engraved disc and border bands','ED-07','Check the distance between the upper band and the underside of the lintel trim. A deep cover strip could hide the border while leaving the disc untouched.'],
['Long pull beside horizontal bands','ED-27','Use the outer face of the pull when marking the clearance beside the wall return. Check the horizontal seams against the height of any adjoining stone courses.'],
['Single gold-tone horizontal pull','ED-09','Mark the reach point on both the front elevation and the side section. That gives the installer a way to check hand room behind the bar when the wall finish projects outward.'],
['Paired textured lights and sidelights','ED-03','Ask for two daylight views of the glazing, one from the street and one from inside. The four upright glazed elements frame the approach differently from a single large opening.'],
['Black wave field and slim pull','ED-01','Place the sample beside the proposed pull finish. A narrow reflected highlight on the gold tone should still be distinguishable from the changing highlights on the adjacent ridges.'],
['Radiating ribs and split fan pull','ED-35','Mark where the fan opens across the two leaves. A view with the main leaf ajar helps explain how the fan divides and where the visitor takes hold.'],
['Faceted black and wood-look planes','ED-33','Decide which surface faces a visitor arriving from the side. The diagonal join can appear central from the street and shift toward the edge as someone approaches the handle.'],
['Rounded black geometric relief','ED-45','Compare the rounded lines to surrounding panels in reflected evening light. The matching pulls add a second bright shape that is less apparent in a flat elevation drawing.'],
['Stepped surround and parallel pulls','ED-32','Dimension each recess of the wall return independently of the decorative stepped surround. Show enough of the elevation to distinguish the outer shadow line from the actual frame edge.'],
['Shallow arch and coloured glass','ED-41','Look through the coloured details against both a bright sky and a furnished interior. Include both sidelights on any marked-up drawing so the glazed width is not mistaken for clear passage.'],
['Charcoal flush leaf beside glass','ED-29','Use the partly open reference to discuss what a visitor sees from the hinge side. The narrow dark outline against full-height glass deserves a separate junction detail.'],
['Copper sunburst on rippled ground','ED-43','Place a simple wall-finish sample beside the sunburst rather than another strongly patterned surface. From an oblique approach the centre hardware catches light earlier than the surrounding ripples.'],
['Segmented crescent on dark ground','ED-19','Identify the top of the crescent on the marked-up elevation. If the handing changes, agree the direction of the motif as a distinct design decision.'],
['Stepped panels with central star','ED-45','A single front view should include the corners of both leaves. Cropping closely to the small star hides the stepped borders that establish the scale of the design.'],
['Concentric relief and square medallion','ED-08','Check the edge of the small rounded square at the distance of an arriving visitor. A polished surround can compete with this accent even when its colour matches.'],
['Curved bands on wood-look grain','ED-37','Trace a single band from the centre of the face towards the edge. At the return, ask the factory to illustrate its termination separately from the direction of the grain.'],
['Carved arch and dark pull','ED-39','Record the spring points on both jambs and the height at the crown. A rectangular width and height alone do not describe the rounded timber-look perimeter.'],
['Pewter curves and rectangular blocks','ED-04','Review how the blocks divide the sweeping lines when the leaves are closed. Request a side view if the distance between the gripping surface and the relief matters to the specification.'],
['Branch-like glazing bars','ED-02','Choose a view through the glass that includes the space behind the bars. The silhouette of the branching pattern changes considerably against foliage, pale plaster or a dark interior.'],
['Horizontal wood-look grain and sidelight','ED-44','Label the narrow glazed strip as fixed on the opening sketch if that is the desired layout. The clear walk-through dimension belongs to the moving leaf.'],
['Vertical honey-tone grain','ED-50','A straight-on picture with the pair closed reveals any change of grain direction at the seam. Place a second wood sample in the same light before selecting an adjacent cladding finish.'],
['Amber strip and glazed edge','ED-18','Look at the amber strip beside the actual exterior glazing sample. Strong reflections from the pane may brighten the vertical accent from one approach and hide it from another.'],
['Geometric leadwork and raised lower panels','ED-41','Mark the transition between glass and solid panel on the elevation. This makes it easier to compare the geometry with the sill lines of windows next to the entrance.'],
['Narrow perforated vertical inset','ED-29','Ask for a close photograph of the rounded ends of the inset. An entrance elevation shows its position but may not show the scale or spacing of individual perforations.'],
['Gold-tone outlines and paired pulls','ED-16','Indicate which nearby metalwork is meant to match the long pulls. A match to the fine outline alone can look different when the broader hardware reflects the sky.'],
['Overlapping dark facets','ED-14','Study the seam at the narrow pull section from a side approach. The visual depth created by the facets and the actual projection of the hardware are two different measurements.'],
['Ivory ring and fine radial lines','ED-07','Check the pale face next to a full-size wall sample in shade. The ring relies on fine surface contrast, so small samples photographed under different lights can be misleading.'],
['Split fan over silver lines','ED-13','Use a closed-pair detail to locate the point where the fan divides. Ask to see the edge of each pull with the main leaf open before approving a centre-joint detail.'],
['Navy leaves and curved panel profiles','ED-05','Set the height of the nearby wall panelling on the same elevation as the curved insets. Their apparent symmetry depends on viewing both leaves together.'],
['Branching grooves in wood-look faces','ED-23','Pick two or three branches near the centre and trace their continuation across the closed seam. That is a practical detail to mark on an approval photograph.'],
['Regular stud grid and upper panel','ED-21','Count the rows that sit above the moving leaves on the reference. Draw the upper panel as a distinct part so a height change is not allocated to the leaves by mistake.'],
['Rounded bronze-tone ornamental arch','ED-24','Use a template of the masonry arch with an exterior photograph. The profile above the hinge side needs the same attention as the crown when considering an opening leaf.'],
['Staggered red-brown blocks','ED-33','A grazing light reveals the different block depths; straight-on lighting emphasizes their colour instead. Pick the lighting condition that best represents the approach when reviewing the finish.'],
['Diamond glazing in blue-gray frames','ED-17','Match the scale of the diamond grid to the viewing distance from the driveway. Include a wider view with adjacent windows so the small and large glazing divisions can be compared.'],
['Pale bands across brown leaves','ED-28','Mark a single band on the closed elevation and follow it across the seam. The open reference is useful for understanding where that line stops on the leading edge.'],
['Overlapping silver fan ribs','ED-19','Test the silver finish next to the proposed wall light. Its mounting height matters here because the ribs converge low on the face rather than at eye level.'],
['Broad warm bands and tall sidelights','ED-27','Identify each fixed glazed panel in the order schedule. On a wide elevation it is easy to confuse the overall assembly width with the span of the moving leaf.'],
['Three stepped square motifs','ED-21','Check the vertical stack of squares against the centre line of the landing. A side approach emphasizes their stepped profiles; a front elevation gives a better reading of their spacing.'],
['Sage arch and ornamental lower panels','ED-36','Take the sage finish sample to the porch and place it next to the stone or painted trim. Softly coloured surfaces can shift noticeably beside warm masonry.'],
['Warm ring against jade contours','ED-12','Measure hand clearance behind the ring separately from the depth of the relief. An oblique detail at hand height shows how the hardware sits above the irregular face.'],
['Pale veining between glazed panels','ED-44','Mark a distinctive vein on the drawing if its direction matters to the design. Ask for the actual finish sample before matching the entrance to any adjacent stone.'],
['Square lattice on terracotta-tone leaf','ED-31','Look at the lattice against the masonry and against the open doorway. The change in background affects how much of the grid can be read from the approach.'],
['Light wood-look pair and warm pulls','ED-28','Check the grain direction to either side of the dark seam. A photograph at hand height will also show the colour of the centred pulls against the lighter face.']
];

export function procurement(p, catalog = [], modelSize) {
 const ix=Number(p.code.slice(3))-1;
 const [detail,other,inspection]=decisions[ix];
 const comparison=catalog.find(item=>item.code===other);
 const guide=designNotes[ix];
 const paragraphs=[guide,inspection];
 if(comparison)paragraphs.push('Compare '+p.code+' with '+comparison.code+'. '+comparison.description+' When presenting the two options, use the same approach view and mark the detail the buyer wants to keep: '+detail.toLowerCase()+'.');

 const viewNotes=p.images.map(view=>view.alt).filter(Boolean);
 if(viewNotes.length)paragraphs.push('When identifying '+p.code+' from a video, compare the full frame with this catalog view: '+viewNotes[0]+'. Keep the model reference on the elevation when forwarding it to your installer.');
 const guideSize=modelSize?.split(' × ');
 const packageGuide={
   Glazed:'Ask the supplier to mark the glass type in each separate panel. Include which side faces the street and whether an approaching visitor should see through the glass after dark. Where a privacy texture is critical, view a physical sample against the light from the proposed entrance.',
   Classic:'For a traditional surround, send a section through the head as well as a front elevation. Identify the finished wall line, the trim projection and the threshold level. This allows the frame and decorative profiles to be reviewed together before the surround is fabricated.',
   Statement:'For a sample approval, include a view from the normal arrival direction and a second photograph under side light. Note the viewing distance. That combination shows which marks belong to the design and which highlights will move when the entrance lighting changes.',
   Modern:'On a dimensioned elevation, show the joint nearest the frame on each side. Confirm which lines should continue into the wall cladding or adjoining glass. Indicate the final floor buildup at the threshold so the proposed proportions can be reviewed against the finished opening.'
 };
 paragraphs.push(packageGuide[p.category]||packageGuide.Modern);
 if(guideSize)paragraphs.push('The interactive '+p.code+' study starts from a '+guideSize[0]+' mm wide by '+guideSize[1]+' mm high frame. To compare it with your opening, enter the measured dimensions in Studio 3D, choose the exterior finish and save that version to your project. These values describe the model on screen. Record the actual frame requirement, structural opening and clear passage separately for quotation.');
 const evidence=p.images.find(i=>i.source==='workshop'&&!/detail|close/i.test(i.alt));
 if(evidence)paragraphs.push('For the workshop reference, look for the view labelled “'+evidence.alt+'.” Compare it with the studio image when reviewing '+detail.toLowerCase()+'. Send the model number with any marked-up image so the sales team can identify the exact view.');
 else paragraphs.push('If your purchase decision depends on '+detail.toLowerCase()+', ask for a current production photograph of '+p.code+' alongside the selected finish sample. Use the gallery to specify which side or detail to photograph and include the delivery destination in your request.');
 const rows=[['Model shown',p.code],['Detail to review',detail]];
 if(modelSize)rows.push(['3D preview size (W × H)',modelSize+' mm · illustrative model; confirm the actual opening on a drawing.']);
 rows.push(['Comparison model',other],['Order specification','Submit opening measurements, quantity and delivery city with this model reference.']);
 return {paragraphs,rows};
}
