import * as App from "./app.js";
import * as Util from "./util.js";

class Picker {
    #app = null;
    #view = null;

    #name = "Untitled Palette";
    #groups = [];

    #activeSwatch = null;

    #bCanLeaveSwatchEditor = false;
    #bMonochrome = false;
    #bNeedsSaving = false;
    #bIsSamePal = false; //Used to save some annoying save dialogs since we are already in the same project

    #tempLastLoadName = "";

    constructor(app) {
        this.#app = app;

        this.#view = {
            paletteNameHeader: document.querySelector("#app_element-name"),
            paletteNameHeaderEdit: document.querySelector("#app_element-name-editable"),
            paletteSaveReminder: document.querySelector("#app_needs-saving"),

            //Zones
            spaceBG: document.querySelector("#app_generated-palette-bg"),
            spaceName: document.querySelector("#app_name-space"),
            spaceLine: document.querySelector("#app_color-line"),
            spaceColor: document.querySelector("#app_color-space"),

            //Name Zone
            spaceName_Groups: [], //Collection of divs

            //Line Zone
            spaceLine_Swatches: [], //Collection of divs

            //Color Zone
            spaceColor_Cursor: document.querySelector("#app_color-space-cursor"),

            //Color Space --- Swatch Editor
            //NOTE: If you are making changes to the swatch editor, edit the setSwatchEditorFocus funcs to reflect them!
            swatchEdMain: document.querySelector(".swatch-editor"),
            //...
            swatchButton: document.querySelector("#app_swatch-edit"),
            swatchClose: document.querySelector("#app_swatch-close"),
            swatchDelete: document.querySelector("#app_swatch-delete"),
            swatchNumRollR: document.querySelector("#app_swatch-edit-r"),
            swatchNumRollRSlide: document.querySelector("#app_swatch-edit-r-range"),
            swatchNumRollG: document.querySelector("#app_swatch-edit-g"),
            swatchNumRollGSlide: document.querySelector("#app_swatch-edit-g-range"),
            swatchNumRollB: document.querySelector("#app_swatch-edit-b"),
            swatchNumRollBSlide: document.querySelector("#app_swatch-edit-b-range"),
            swatchNumRollA: document.querySelector("#app_swatch-edit-a"),
            swatchNumRollASlide: document.querySelector("#app_swatch-edit-a-range"),

            // View modes
            viewModeColorRadio: document.querySelector("#app_view-mode-color"),
            viewModeMonoRadio: document.querySelector("#app_view-mode-mono"),

            //Buttons
            saveButton: document.querySelector("#app_save-palette")
        }

        this.#view.swatchEdMain.classList.add("hidden");

        this.#view.paletteNameHeader.addEventListener("click", (event) => {this.onClick_PaletteName(event);});
        this.#view.paletteNameHeaderEdit.addEventListener("blur", () => {this.onDefocus_PaletteNameEditor();});
        this.#view.paletteNameHeaderEdit.addEventListener("change", () => {this.onDefocus_PaletteNameEditor();});

        this.#view.viewModeColorRadio.addEventListener("click", () => {this.onClick_ViewModeColor();});
        this.#view.viewModeMonoRadio.addEventListener("click", () => {this.onClick_ViewModeMono();});

        this.#view.spaceName.addEventListener("mousemove", (event) => {this.onMove_NameSpace(event);});
        this.#view.spaceName.addEventListener("click", (event) => {this.onClick_NameSpace(event);});

        this.#view.spaceColor.addEventListener("mouseenter", (event) => {this.onEnter_ColorSpace(event);});
        this.#view.spaceColor.addEventListener("mouseleave", (event) => {this.onLeave_ColorSpace(event);});
        this.#view.spaceColor.addEventListener("mousemove", (event) => {this.onMove_ColorSpace(event);});
        this.#view.spaceColor.addEventListener("click", (event) => {this.onClick_ColorSpace(event);});

        this.#view.saveButton.addEventListener("click", () => this.onClick_SaveButton());

        //
        //

        Util.hoverToolTip(this.#view.paletteNameHeader, "<p>Click to edit the palette name.</p>");
        Util.hoverToolTip(this.#view.paletteSaveReminder, '<p style="font-size: 1.4em"><strong>Remember to save your work!</strong></p>');
        Util.hoverToolTip(document.querySelector("#deco_view-mode-color-radio"), "<h2>Color</h2>");
        Util.hoverToolTip(document.querySelector("#deco_view-mode-mono-radio"), "<h2>Monochrome</h2>");

        setTimeout(() => {this.loadTempSessionPalette()}, 10);

        this.#bIsSamePal = true;
    }

    update() {

    }

    updateGroupRender() {
        // ---- Line Render
        let line = this.#view.spaceLine;
        line.innerHTML = "";

        for(let i = 0; i < this.#groups.length; i++) {
            let sColl = this.#groups[i].swatches;
            for(let ii = 0; ii < sColl.length; ii++) {
                sColl[ii].updateRender();
                line.appendChild(sColl[ii].element);
            }
        }

        this.#view.paletteNameHeader.textContent = this.#name;
        if (this.#bNeedsSaving)
            this.#view.paletteSaveReminder.classList.remove("hidden");
        else
            this.#view.paletteSaveReminder.classList.add("hidden");

        this.updateGeneratedBG();
    }

    updateGeneratedBG() {
        let bg = this.#view.spaceBG;
        let subBGs = [];
        bg.innerHTML = "";
        
        let spaceLineRect = this.#view.spaceLine.getBoundingClientRect();

        //Also mobile focused here right now

        for(let i = 0; i < this.#groups.length; i++) {
            // ------------------ BASE DIV
            let groupSize = this.#groups[i].getSize();
            let divCol = document.createElement("div");
            divCol.classList.add("generated-bg");
            let remainingHeight = ((groupSize.realMax - groupSize.realMin) / spaceLineRect.height) * 100;

            let styleText = 
            `top: ${(groupSize.realMin / spaceLineRect.height) * 100}%; height: ${remainingHeight}%`;
            divCol.setAttribute("style", styleText);

            // ------------------- SWATCH DIVS
            let sColl = this.#groups[i].swatches;
            let remainingSize = 1;
            for(let s = 0; s < sColl.length; s++) {
                //The div needs to be created to center the swatch to the div.
                let swatchDiv = document.createElement("div");
                swatchDiv.classList.add("generated-bg-palette");
                
                //Starating pos is end half of the previous swatch, 0 if its the first
                let startPos = 0;
                if(s != 0) {
                    //startPos = sColl[s].offset - (sColl[s-1].offset / 2);
                    //startPos = sColl[s].offset - (prevSize / 2);
                    //startPos = sColl[s-1].offset + (sColl[s-1].offset / 2);
                    startPos = Util.lerp(sColl[s-1].offset, sColl[s].offset, 0.5);
                }

                //Ending pos is the starting pos of the first half of the next swatch, the rest of the remaining split if there isnt any
                let endSize = remainingSize;
                if(s+1 < sColl.length) {
                    //endSize = (sColl[i].offset + (sColl[i].offset / 2)) - startPos;
                    endSize = (Util.lerp(sColl[s].offset, sColl[s+1].offset, 0.5)) - startPos;
                }

                remainingSize -= endSize;

                // DONE
                let color = this.#bMonochrome ? sColl[s].monoColor : sColl[s].color;
                styleText = 
                `top: ${startPos * 100}%; height: ${endSize * 100}%; ` + 
                `background-color: rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})`;
                swatchDiv.setAttribute("style", styleText);
                divCol.appendChild(swatchDiv);
            }

            // ------------------- FINALIZE
            bg.appendChild(divCol);
        }
    }

    // ------------ EVENTS

    onClick_PaletteName(event) {
        this.#view.paletteNameHeader.classList.add("hidden");
        this.#view.paletteNameHeaderEdit.classList.remove("hidden");

        this.#view.paletteNameHeaderEdit.value = this.#name;
        this.#view.paletteNameHeaderEdit.focus();
    }

    onDefocus_PaletteNameEditor(event) {
        this.#view.paletteNameHeaderEdit.classList.add("hidden");
        this.#view.paletteNameHeader.classList.remove("hidden");

        this.#name = this.#view.paletteNameHeaderEdit.value;

        this.saveTempSessionPalette();
        this.updateGroupRender();
    }

    onClick_ViewModeColor() {
        this.#bMonochrome = false;
        
        this.updateGroupRender();
    }

    onClick_ViewModeMono() {
        this.#bMonochrome = true;
        this.updateGroupRender();
    }

    onClick_SaveButton() {
        this.save(this.#name);
        this.updateGroupRender();
    }

    //
    //

    onMove_NameSpace(event) {
        
    }

    onClick_NameSpace(event) {

    }

    //
    //

    onEnter_ColorSpace(event) {
        this.#app.view.cursor.classList.remove("hidden");
        this.#view.spaceColor_Cursor.classList.remove("hidden");
    }

    onLeave_ColorSpace(event) {
        this.#app.view.cursor.classList.add("hidden");
        this.#view.spaceColor_Cursor.classList.add("hidden");
    }

    onMove_ColorSpace(event) {
        let cur = this.#view.spaceColor_Cursor;

        if(this.#activeSwatch !== null) {
            cur.classList.add("hidden");
            return;
        }
        
        let localPos = Util.localCoords(this.#view.spaceColor, event);
        let cursorSize = cur.getBoundingClientRect();

        cur.setAttribute("style", `top: ${localPos.y - (cursorSize.height / 2)}px; width: ${localPos.x}px`);
    }

    onClick_ColorSpace(event) {
        //Ignore if the swatch editor is active
        if(this.#activeSwatch !== null) {
            if(this.#bCanLeaveSwatchEditor) this.hideSwatchEditor();
            return;
        }

        let clickPos = Util.localCoords(this.#view.spaceColor, event);
        vlog(`PICKER COLOR SPACE CLICK: X:${clickPos.x} Y:${clickPos.y} -----------------------`);

        //if there are no color groups (like a fresh load, then make one!)
        if(this.#groups.length <= 0) {
            let rect = this.#view.spaceColor.getBoundingClientRect();

            let swatch = [new ColorSwatch(0, clickPos.y / rect.height, new Color(0, 0, 0, 255))];
            let group = new ColorGroup(0, swatch);
            group.minRange = 0;
            group.maxRange = 1;
            this.#groups.push(group);

            this.#bNeedsSaving = true;
            this.updateGroupRender();
            this.saveTempSessionPalette();
            return;
        }

        //Figure out the group space index we need to modify by grabbing position
        // After which we can then determine the index we need by gather the available groups and comparing their regions
        for(let i = 0; i < this.#groups.length; i++) {
            //TODO: MOBILE ONLY RIGHT NOW MODIFY THIS HERE TO SUPPORT DESKTOP (anything that has to do with clickPos.y)
            let calcRegion = this.#groups[i].getSize();
            vlog(`TESTING: ${calcRegion.realMin} [GROUP ${i}] > ${clickPos.y}`);
            if(calcRegion.realMin > clickPos.y) continue;

            let group = this.#groups[i];
            let swatches = group.swatches;

            //Once we find our group lets round down further by determining which section of space in the swatches we need to index
            // since float is never truly epsilon and always 'floats' around a set value we should realisticly never hit the same number
            // a local space conversion is needed to figure out the offset, this time in [0-1] within the group itelf
            let localRangePos = (clickPos.y - calcRegion.realMin) / calcRegion.realMax;
            let targetSwatch = 0;
            for(targetSwatch = 0; targetSwatch < swatches.length; targetSwatch++) {
                if(swatches[targetSwatch].offset < localRangePos) continue;

                //If we are after the swatch in question then create one AFTER this one
                break;
            }

            //If we have a swatch and we are VERY close to one, then skip as this will create conflicts
            const bailOutRange = 0.05;
            if(targetSwatch !== swatches.length) {
                //Check the prev swatch and the next swatch if we have ample amounts of space
                const bTooClose = (swatches[targetSwatch].offset - localRangePos < bailOutRange) || 
                            (targetSwatch-1 >= 0 && localRangePos - swatches[targetSwatch-1].offset < bailOutRange)

                if(bTooClose) {
                    this.#app.appDestroyToolTip("gap-warning")
                    this.#app.appPushToolTip("gap-warning", "<p>You are too close to a swatch!</p>", 3000);
                    break;
                }
            }

            //However if we dont find a suitable swatch to create after, then we must be the new last
            if(targetSwatch === swatches.length)
                targetSwatch = -1;

            vlog(`PICKER COLOR SPACE CONV --> GROUPIDX:${i} 0-1RANGE:${localRangePos} SWATCHIDX:${targetSwatch}`);

            let lerpR = 0;
            let lerpG = 0;
            let lerpB = 0;

            if(targetSwatch === 0) {
                lerpR = swatches[0].color.r;
                lerpG = swatches[0].color.g;
                lerpB = swatches[0].color.b;
            }
            else if(targetSwatch === -1) {
                lerpR = swatches[swatches.length - 1].color.r;
                lerpG = swatches[swatches.length - 1].color.g;
                lerpB = swatches[swatches.length - 1].color.b;
            }
            else {
                let alpha =  (swatches[targetSwatch].offset - localRangePos) / (swatches[targetSwatch].offset - swatches[targetSwatch-1].offset)
                vlog(`alpha: ${alpha}`);
                //We must be in between
                lerpR = Util.lerp(swatches[targetSwatch-1].color.r, swatches[targetSwatch].color.r, alpha);
                lerpG = Util.lerp(swatches[targetSwatch-1].color.g, swatches[targetSwatch].color.g, alpha);
                lerpB = Util.lerp(swatches[targetSwatch-1].color.b, swatches[targetSwatch].color.b, alpha);
            }

            let n = new ColorSwatch(targetSwatch, localRangePos, new Color(lerpR, lerpG, lerpB, 255));
            group.addSwatch(n, targetSwatch);

            this.#bNeedsSaving = true;
            this.setSwatchEditorFocus(n);
            this.updateGroupRender();
            this.saveTempSessionPalette();
            break;
        }

        vlog(`PICKER COLOR SPACE CLICK END --------------------------------------`);
    }

    // -----------------
    // SWATCH EDITOR

    setSwatchEditorFocus(swatch) {
        //Reset the swatch editor for the next swatch if it hasnt closed yet
        if(this.#activeSwatch !== null)
            this.hideSwatchEditor();

        this.#bCanLeaveSwatchEditor = true;

        //Assign events
        let edClose = this.#view.swatchClose;
        let edDelete =this.#view.swatchDelete;
        let edR = this.#view.swatchNumRollR;
        let edG = this.#view.swatchNumRollG;
        let edB = this.#view.swatchNumRollB;
        let edA = this.#view.swatchNumRollA;
        let edGeneral = this.#view.swatchButton;
        this.#activeSwatch = swatch;

        const f = () => {
            let col = new Color(edR.value, edG.value, edB.value, edA.value);
            this.#activeSwatch.color = col;
            this.#activeSwatch.group.update();
            this.#activeSwatch.updateRender();
            this.#bNeedsSaving = true;
            this.updateGroupRender();
            this.saveTempSessionPalette();
        };
        
        edClose.addEventListener("click", () => {
            this.hideSwatchEditor();
        });

        edDelete.addEventListener("click", () => {
            //TODO: this isnt dynamic yet
            this.#groups[0].removeSwatch(this.#activeSwatch);
            
            if(this.#groups[0].swatches.length <= 0)
                this.#groups = []; //Delete everything

            this.updateGroupRender();
            this.hideSwatchEditor();

            //commit
            this.#bNeedsSaving = true;
            this.saveTempSessionPalette();
        });

        edR.value = Math.floor(swatch.color.r);
        edR.addEventListener("change", f);

        edG.value = Math.floor(swatch.color.g);
        edG.addEventListener("change", f);

        edB.value = Math.floor(swatch.color.b);
        edB.addEventListener("change", f);

        edA.value = Math.floor(swatch.color.a);
        edA.addEventListener("change", f);

        edGeneral.value = "#" + edR.value.toString(16) + edG.value.toString(16) + edB.value.toString(16);
        edGeneral.addEventListener("change", () => {
            let convR = parseInt(`0x${edGeneral.value[1]}${edGeneral.value[2]}`, 16);
            let convG = parseInt(`0x${edGeneral.value[3]}${edGeneral.value[4]}`, 16);
            let convB = parseInt(`0x${edGeneral.value[5]}${edGeneral.value[6]}`, 16);
            let col = new Color(convR, convG, convB, edA.value);
            edR.value = convR;
            edG.value = convG;
            edB.value = convB;
            this.#activeSwatch.color = col;
            this.#activeSwatch.updateRender();
            this.#bNeedsSaving = true;
            this.updateGroupRender();
        });

        this.#view.swatchEdMain.addEventListener("mouseenter", () => {
            vlog("Cant leave swatch editor");
            this.#bCanLeaveSwatchEditor = false;
        })

        this.#view.swatchEdMain.addEventListener("mouseleave", () => {
            vlog("Can leave swatch editor");
            this.#bCanLeaveSwatchEditor = true;
        })

        //this.#view.swatchEdMain.classList.remove("hidden");
        this.#view.swatchEdMain.removeAttribute("style");
        this.#view.spaceColor.classList.remove("cursor-hide");
    }

    hideSwatchEditor() {
        this.#activeSwatch = null;
        this.#bCanLeaveSwatchEditor = false;

        //Reconstruct the nodes to clear events
        let v = this.#view;
        v.swatchButton = v.swatchButton.cloneNode();
        v.swatchButton.classList.add('hidden');
        v.swatchClose = v.swatchClose.cloneNode();
        v.swatchClose.textContent = "Close";
        v.swatchDelete = v.swatchDelete.cloneNode();
        v.swatchDelete.textContent = "Delete";
        let swatchDiv = document.querySelector(".swatch-editor-colorpicker");
        swatchDiv.innerHTML = "";
        swatchDiv.appendChild(v.swatchButton);
        swatchDiv.appendChild(v.swatchClose);
        swatchDiv.appendChild(v.swatchDelete);

        //
        //

        v.swatchNumRollR = v.swatchNumRollR.cloneNode();
        v.swatchNumRollRSlide = v.swatchNumRollRSlide.cloneNode();
        v.swatchNumRollRSlide.classList.add('hidden');
        v.swatchNumRollG = v.swatchNumRollG.cloneNode();
        v.swatchNumRollGSlide = v.swatchNumRollGSlide.cloneNode();
        v.swatchNumRollGSlide.classList.add('hidden');
        v.swatchNumRollB = v.swatchNumRollB.cloneNode();
        v.swatchNumRollBSlide = v.swatchNumRollBSlide.cloneNode();
        v.swatchNumRollBSlide.classList.add('hidden');
        v.swatchNumRollA = v.swatchNumRollA.cloneNode();
        v.swatchNumRollASlide = v.swatchNumRollASlide.cloneNode();
        v.swatchNumRollASlide.classList.add('hidden');
        let rollDiv = document.querySelector(".swatch-editor-numroll");
        rollDiv.innerHTML = "";
        rollDiv.appendChild(v.swatchNumRollR);
        rollDiv.appendChild(v.swatchNumRollRSlide);
        rollDiv.appendChild(v.swatchNumRollG);
        rollDiv.appendChild(v.swatchNumRollGSlide);
        rollDiv.appendChild(v.swatchNumRollB);
        rollDiv.appendChild(v.swatchNumRollBSlide);
        rollDiv.appendChild(v.swatchNumRollA);
        rollDiv.appendChild(v.swatchNumRollASlide);

        //this.#view.swatchEdMain.classList.add("hidden");
        this.#view.swatchEdMain.setAttribute("style", "display: none");
        this.#view.spaceColor.classList.add("cursor-hide");
    }

    // --------- SAVING & LOADING

    save(palName, bForce = false) {
        //Seperators have been deprecated for the time being, so we are just saving one group right now
        if(this.#groups.length <= 0) {
            vlog("Nothing to save for " + palName);
            return false;
        }

        //Check if we already have a palette under the same name
        const test = localStorage.getItem("SAVE-" + palName);
        if(!this.#bIsSamePal && test !== null && !bForce) {
            this.#app.appPushMsgBox(
                "save-warning", 
                "Save over an existing palette?", 
                "Do you want to save over an existing palette of the same name?", 
                ["Yes", "No"], 
                (event, buttonIndex) => {this.#handleSaveWarningMsgBox(event, buttonIndex);});
            return false;
        }

        vlog("Saved to SAVE-"+palName);
        this.#bNeedsSaving = false;
        localStorage.setItem("SAVE-" + palName, this.#groups[0].toString());
        return true;
    }

    #handleSaveWarningMsgBox(event, buttonIndex) {
        if(buttonIndex == 1)  {
            //Yes
            this.save(this.#name, true);
        }

        this.#app.appDestroyMsgBox("save-warning");
    }

    saveTempSessionPalette() {
        if(this.#groups.length <= 0) {
            return false;
        }

        vlog("Saved session palette");
        sessionStorage.setItem("TEMP", this.#name + "+++" + this.#groups[0].toString());
    }

    load(palName, bForce = false) {
        if(this.#bNeedsSaving && !bForce) {
            this.#tempLastLoadName = palName;
            this.#app.appPushMsgBox(
                "load-warning",
                "Save changes?",
                "Do you want to save your changes?",
                ["Yes", "No", "Cancel"],
                (event, index) => {this.#handleLoadWarningMsgBox(event, index);}
            );
            return false;
        }

        let seralizedGroup = localStorage.getItem("SAVE-" + palName);
        if(seralizedGroup === null) {
            vlog("Nothing to load for " + palName);
            return false;
        }

        //Destroy the current groups and load the palette
        let grp = new ColorGroup(0);
        grp.setFromSerialized(seralizedGroup);
        this.#groups = [grp];

        vlog("Loaded SAVE-"+palName)
        this.#name = palName;

        this.#bNeedsSaving = false;
        this.updateGroupRender();
        return true;
    }

    #handleLoadWarningMsgBox(event, buttonIndex) {
        if(buttonIndex == 0) {
            //Yes
            this.save(this.#name, true);
            this.load(this.#tempLastLoadName, true);
        }
        else if(buttonIndex == 1) {
            //No
            this.load(this.#tempLastLoadName, true);
        }

        this.#app.appDestroyMsgBox("load-warning");
    }

    loadTempSessionPalette() {
        let searlizedData = sessionStorage.getItem("TEMP");

        if(searlizedData === null) {
            return false;
        }

        searlizedData = searlizedData.split("+++");
        let seralizedGroup = searlizedData[1];
        let grp = new ColorGroup(0);
        grp.setFromSerialized(seralizedGroup);
        this.#groups = [grp];

        this.#name = searlizedData[0];

        this.#bNeedsSaving = true;
        this.updateGroupRender();
        return true;
    }

    #appendToSaves(newSave) {
        let searlizedList = localStorage.getItem("INDEX");
        if(searlizedList === null) {
            //Create a new index if we dont have one already
            localStorage.setItem("INDEX", newSave);
        }

        searlizedList += "|" + newSave;
        localStorage.setItem("INDEX", searlizedList);
    }

    // --------------------------

    get view() {return this.#view;}
    get groups() {return this.#groups;}
    get bMonochrome() {return this.#bMonochrome;}
}

let pickerSingleton = null;

export function initPicker(app) {
    pickerSingleton = new Picker(app);
}

export function tickPicker() {
    pickerSingleton.update();
}

export function getPicker() {
    return pickerSingleton;
}

function vlog(msg) {App.appSingleton.verboseLog(msg);}

/*
    --------------
    PICKER DATA
    --------------
*/

export class Color {
    #r = 0;
    #g = 0;
    #b = 0;
    #a = 0;

    constructor(R, G, B, A) {
        this.#r = R;
        this.#g = G;
        this.#b = B;
        this.#a = A;
    }

    get r() {return this.#r;}
    get g() {return this.#g;}
    get b() {return this.#b;}
    get a() {return this.#a;}
    set r(x) {return Math.max(0, Math.min(x, 255));}
    set g(x) {return Math.max(0, Math.min(x, 255));}
    set b(x) {return Math.max(0, Math.min(x, 255));}
    set a(x) {return Math.max(0, Math.min(x, 255));}
}

class ColorSwatch {
    #color = null;
    #colorMono = null;
    #offset = 0;

    #element = null;
    #textElement = null;
    #realSwatchElement = null;

    #saveStr = "";
    #group = null;

    constructor(inIndex, offset, color) {
        this.#color = color;
        this.#colorMono = new Color(0, 0, 0, 0);
        this.#offset = offset;
        
        this.#createElement();
        this.#updateText();
        this.#calcMono();
    }

    setFromSerialized(searlizedStr) {
        let data = searlizedStr.split(",,");
        this.#offset = parseFloat(data[0]);
        this.#color = new Color(parseInt(data[1]), parseInt(data[2]), parseInt(data[3]), parseInt(data[4]));
        this.#colorMono = new Color(0,0,0,0);

        this.#createElement();
        this.#updateText();
        this.#calcMono();
    }

    get color() {return this.#color;}
    set color(x) {
        this.#color = x;

        this.#updateText();
        this.#calcMono();
    }

    get monoColor() {return this.#colorMono;}

    get group() {return this.#group;}
    set group(x) {this.#group = x;}

    get offset() {return this.#offset;}
    set offset(x) {this.#offset = Math.max(0.0, Math.min(x, 1.0));}

    get element() {return this.#element;}

    #createElement() {
        let elem = document.createElement("div");
        elem.classList.add("color-line-swatch");
        elem.classList.add("cursor-click");

        let colCode = document.createElement("p");
        elem.appendChild(colCode);

        let rSwatchElement = document.createElement("div");
        rSwatchElement.classList.add("color-line-swatch-monoreal");
        rSwatchElement.classList.add("noclick");
        elem.appendChild(rSwatchElement);

        this.#element = elem;
        this.#textElement = colCode;
        this.#realSwatchElement = rSwatchElement
    }

    #calcMono() {
        let tR = this.#color.r;
        let tG = this.#color.g;
        let tB = this.#color.b;
        let tA = this.#color.a;
        let avgC = (tR + tG + tB) / 3;

        this.#colorMono = new Color(avgC, avgC, avgC, 255);
    }

    updateRender() {
        //This only works in the mobile layout right now
        const p = pickerSingleton;
        let elem = this.#element;
        let pos = this.#group.getSize();
        vlog(`SWATCH --- pos.realMax: ${pos.realMax} * ${this.#offset} ==> ${pos.realMax * this.#offset}`);

        let col = pickerSingleton.bMonochrome ? this.#colorMono : this.#color;
        let styleStr = 
        `background-color: rgba(${col.r}, ${col.g}, ${col.b}, ${col.a});` + 
        `top: ${pos.realMax * this.#offset}px; left: 50%`;
        elem.setAttribute("style", styleStr);

        //
        //

        this.#realSwatchElement.setAttribute("style", 
            `background-color: rgba(${this.#color.r}, ${this.#color.g}, ${this.#color.b}, ${this.#color.a});`
        );

        if(pickerSingleton.bMonochrome)
            this.#realSwatchElement.classList.remove("hidden");
        else 
            this.#realSwatchElement.classList.add("hidden");

        //Assign swatch editor events
        elem.addEventListener("click", () => {pickerSingleton.setSwatchEditorFocus(this);});
    }

    #updateText() {
        this.#textElement.textContent = `#${Math.floor(this.#color.r).toString(16)}${Math.floor(this.#color.g).toString(16)}${Math.floor(this.#color.b).toString(16)} ${Math.floor(this.#color.a).toString(16)}`;
        
        //SaveStr Format: OFFSET#,,R,,G,,B,,A
        this.#saveStr = `${this.#offset},,${this.#color.r},,${this.#color.g},,${this.#color.b},,${this.#color.a}`;
    }

    toString() {
        return this.#saveStr;
    }
}

class ColorGroup {
    #id = -1;
    #name = "";
    #swatches = [];
    #minRange = 0;
    #maxRange = 0;

    #saveStr = "";

    constructor(inId, inSwatches = null) {
        this.#id = inId;

        if(inSwatches !== null) {
            for(let i = 0 ; i < inSwatches.length; i++) {
                this.addSwatch(inSwatches[i], i);
            }
            //inSwatches.forEach(s => {
                //s.group = this;
            //});

            //this.#swatches = inSwatches;
        }
    }

    setFromSerialized(searlizedStr) {
        let groupdata = searlizedStr.split("--")[0].split("++");
        this.#minRange = groupdata[1];
        this.#maxRange = groupdata[2];

        let data = searlizedStr.split("--")[1].split("|");

        for(let i = 0; i < data.length; i++) {
            let swatch = new ColorSwatch(0, 0, new Color(0,0,0,0));
            swatch.setFromSerialized(data[i]);
            this.addSwatch(swatch, i);
        }
    }

    //inIdx is the position this swatch will be added to, if set and not -1. Swatches on it and after will be pushed by one.
    addSwatch(inSwatch, inIdx = -1) {
        if(inIdx == -1 || inIdx >= this.#swatches.length)
            this.#swatches.push(inSwatch);
        else {
            let tmp = this.#swatches.splice(inIdx);
            this.#swatches.push(inSwatch);
            this.#swatches = this.#swatches.concat(tmp);
        }

        inSwatch.group = this;
        inSwatch.updateRender();
        this.#constructSave();

        vlog(`GROUP [${this.#id}] NEW SWATCH --> #${inIdx} LEN:${this.#swatches.length}`);
    }

    removeSwatch(inSwatch) {
        for(let i = 0; i < this.#swatches.length; i++) {
            if(this.#swatches[i] === inSwatch) {
                vlog(`DELETING ${i}`);
                this.#swatches.splice(i, 1);
                break;
            }
        }

        this.#constructSave();
    }

    //Returns an object with {realMin, realMax}
    getSize() {
        let colLine = pickerSingleton.view.spaceLine;
        let colLineSize = colLine.getBoundingClientRect();

        vlog(`GROUP getSize() #${this.#id} (H:${colLineSize.height})--> minR:${this.#minRange}---maxR:${this.#maxRange}`);

        return {
            realMin: colLineSize.height * this.#minRange,
            realMax: colLineSize.height * this.#maxRange
        }
    }

    //
    //

    update() {
        this.#constructSave();
    }

    #constructSave() {
        let str = this.#id + "++" + this.#minRange + "++" + this.#maxRange + "--";

        //Str format: ColorSwatch|ColorSwatch|ColorSwatch...
        for(let i = 0; i < this.#swatches.length; i++) {
            if(i != 0)
                str += "|";

            str += this.#swatches[i].toString();
        }

        this.#saveStr = str;
    }

    toString() {
        return this.#saveStr;
    }

    get minRange() {return this.#minRange;}
    set minRange(x) {this.#minRange = x;}
    get maxRange() {return this.#maxRange;}
    set maxRange(x) {this.#maxRange = x;}

    get swatches() {return this.#swatches;}
}