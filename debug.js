import * as App from "./app.js";
import * as PalettePicker from "./picker.js";
import * as Util from "./util.js";

const cssDebugBG = "debug-display-bg";

export class DebugState {
    #app = null;
    #bToggle_ViewLayoutBG = false;
    #bToggle_TextOverlay = false;
    #bToggle_ShowOverlays = false;
    #bToggle_Verbose = false;

    #bIsIn_NameSpace = false;
    #bIsIn_ColorSpace = false;

    constructor(app) {
        //Vars
        this.#app = app;
        this.bInMenu = false;

        this.view = {
            main: document.querySelector("#app_debug"),

            toggleMenu: document.querySelector("#app_debug > button"),
            mainMenu: document.querySelector("#app_debug-menu"),

            //All other elements are dynamically added here

            overlayText: document.createElement("p"),

            nameZoneXMarker: document.createElement("div"),
            nameZoneYMarker: document.createElement("div"),
            colorZoneXMarker: document.createElement("div"),
            colorZoneYMarker: document.createElement("div")
        }
        
        //Overlay text setup
        this.view.overlayText.classList.add("debug-overlay");
        this.view.overlayText.classList.add("hidden");
        this.view.overlayText.setAttribute("id", "app_debug-overlay");
        app.view.overlays.appendChild(this.view.overlayText);

        //Marker Setup
        let pal = PalettePicker.getPicker();
        let nameMarkerX = this.view.nameZoneXMarker;
        nameMarkerX.classList.add("blotch-cursor");
        nameMarkerX.classList.add("debug-marker");
        nameMarkerX.classList.add("hidden");
        nameMarkerX.setAttribute("id", "app_debug-namezone-x-marker");
        pal.view.spaceName.appendChild(this.view.nameZoneXMarker);

        let nameMarkerY = this.view.nameZoneYMarker;
        nameMarkerY.classList.add("blotch-cursor");
        nameMarkerY.classList.add("debug-marker");
        nameMarkerY.classList.add("hidden");
        nameMarkerY.setAttribute("id", "app_debug-namezone-y-marker");
        pal.view.spaceName.appendChild(this.view.nameZoneYMarker);

        let colMarkerX = this.view.colorZoneXMarker;
        colMarkerX.classList.add("blotch-cursor");
        colMarkerX.classList.add("debug-marker");
        colMarkerX.classList.add("hidden");
        colMarkerX.setAttribute("id", "app_debug-colzone-x-marker");
        pal.view.spaceColor.appendChild(this.view.colorZoneXMarker);

        let colMarkerY = this.view.colorZoneYMarker;
        colMarkerY.classList.add("blotch-cursor");
        colMarkerY.classList.add("debug-marker");
        colMarkerY.classList.add("hidden");
        colMarkerY.setAttribute("id", "app_debug-colzone-y-marker");
        pal.view.spaceColor.appendChild(this.view.colorZoneYMarker);

        //
        //

        this.tools = [];
        this.stats = [];
        this.overlays = 
            [this.view.overlayText, 
            this.view.nameZoneXMarker,
            this.view.nameZoneYMarker,
            this.view.colorZoneXMarker,
            this.view.colorZoneYMarker];

        document.addEventListener("mousemove", (event) => {this.eventMouseMove(event)});

        //
        //

        // Show the debug menu and assign the functionality
        this.view.main.setAttribute("style", "display: unset");
        this.view.toggleMenu.addEventListener("click", () => {
            this.bInMenu = !this.bInMenu;

            this.view.toggleMenu.textContent = this.bInMenu ? "Close Debug" : "D";
            this.view.mainMenu.setAttribute("style", "display: " + (this.bInMenu ? "unset" : "none"));
            this.view.toggleMenu.setAttribute("style", "width: " + (this.bInMenu ? "100%" + "; position: sticky; top: 0px" : "unset" ));
        })

        // ---- Main Menu
        this.view.mainMenu.setAttribute("style", "display: none");

        // TOOL CONSTRUCTION
        let actionHeader = document.createElement("h2");
        actionHeader.textContent = "Actions";
        this.view.mainMenu.appendChild(actionHeader)

        let swatchHeader = document.createElement("h3");
        swatchHeader.textContent = "Swatches";
        this.view.mainMenu.appendChild(swatchHeader);

        this.constructButtonTool("create-random-swatch", "Create Rand Swatch", this.debugRandomSwatch, "Clicks a random posiiton in the color zone to create a swatch");
        this.constructButtonTool("randomize-swatch-colors", "Randomize Colors", this.debugRandomSwatchColors, "Randomizes all swatch colors");

        let msgHeader = document.createElement("h3");
        msgHeader.textContent = "MsgBox";
        this.view.mainMenu.appendChild(msgHeader);
        
        this.constructButtonTool("push-msg-box", "Push a message", this.debugPushMsgBox);
        this.constructButtonTool("close-msg-box", "Force close message", this.debugCloseMsgBox, "Closes the current message.");
        this.constructStat("msg-box-count", "Message Boxes", statUpdateMsgBoxCounter);
        this.constructStat("msg-box-cur-id", "MsgBox ID", statUpdateMsgBoxID);

        let ttHeader = document.createElement("h3");
        ttHeader.textContent = "Tooltips";
        this.view.mainMenu.appendChild(ttHeader);

        this.constructButtonTool("push-timed-tip", "Push Timed Tooltip", this.debugPushTimeTip);
        this.constructStat("tip-count", "ToolTips", statUpdateToolTipCounter);

        //
        //

        let viewHeader = document.createElement("h2");
        viewHeader.textContent = "View";

        this.view.mainMenu.appendChild(viewHeader);
        this.constructCheckTool("toggle-bgs", "Display Layout BGs", () => {this.debugToggleBGs()});
        this.constructCheckTool("toggle-zone-debugs", "Display Overlays", () => {this.debugToggleZoneCursorInfo();});

        //
        //

        let gnHeader = document.createElement("h2");
        gnHeader.textContent = "General";
        this.view.mainMenu.appendChild(gnHeader);

        this.constructCheckTool("toggle-verbosity", "Verbose", () => {this.debugToggleVerbose()}, "Enables verbose output within the dev console. gets messy.");
        this.constructButtonTool("save", "Save", doASave, "Its on the tin :)");
        this.constructButtonTool("load", "Load", doALoad, "Its also on the tin :)");
        this.constructButtonTool("destroy-sesh-palette", "Delete Session Pal", clearSeshPalette, "Clears the session stored palette for a blank start");

        //
        //

        this.setupHooks();

        setInterval(() => {this.update();}, 500);
        console.log(`DEBUG ENABLED -- ${this.tools.length} TOOLS AVAILABLE -- ${this.stats.length} STATS AVAILABLE`);
    }

    setupHooks() {
        let picker = PalettePicker.getPicker();

        let nameZone = picker.view.spaceName;
        nameZone.addEventListener("mouseenter", () => {App.appSingleton.verboseLog("NAME ZONE ACTIVE"); this.#bIsIn_NameSpace = true;});
        nameZone.addEventListener("mousemove", (event) => {this.onMove_NameSpace(event)});
        nameZone.addEventListener("mouseleave", () => {this.#bIsIn_NameSpace = false;});

        let colorZone = picker.view.spaceColor;
        colorZone.addEventListener("mouseenter", () => {App.appSingleton.verboseLog("COLOR ZONE ACTIVE"); this.#bIsIn_ColorSpace = true;});
        colorZone.addEventListener("mousemove", (event) => {this.onMove_ColorSpace(event)});
        colorZone.addEventListener("mouseleave", () => {this.#bIsIn_ColorSpace = false;});
    }

    constructGenericTool(newID, elementTag) {
        let realID = "app_debug-" + newID;
        let newElem = document.createElement(elementTag);
        newElem.setAttribute("id", realID);

        return {
            id: realID,
            element: newElem
        };
    }

    constructButtonTool(newID, displayText, clickEvent, tooltip = "") {
        let inElem = this.constructGenericTool(newID, "button");
        inElem.element.addEventListener("click", clickEvent);
        inElem.element.textContent = displayText;

        this.view.mainMenu.appendChild(inElem.element);
        if(tooltip.length > 0)
            Util.hoverToolTip(inElem.element, `<p>${tooltip}</p>`);

        this.tools.push(inElem);
    }

    constructCheckTool(newID, displayText, checkEvent, tooltip ="") {
        let inElem = this.constructGenericTool(newID, "input");
        inElem.element.setAttribute("type", "checkbox");
        inElem.element.addEventListener("change", checkEvent);

        let newLabel = document.createElement("label");
        newLabel.setAttribute("for", inElem.id);
        newLabel.textContent = displayText;

        this.view.mainMenu.appendChild(inElem.element);
        this.view.mainMenu.appendChild(newLabel);

        if(tooltip.length > 0) {
            Util.hoverToolTip(inElem.element, `<p>${tooltip}</p>`);
            Util.hoverToolTip(newLabel, `<p>${tooltip}</p>`);
        }

        this.tools.push(inElem);
    }

    constructStat(newID, displayText, updateFunc) {
        let inElem = this.constructGenericTool(newID, "p");

        this.view.mainMenu.appendChild(inElem.element);

        this.tools.push(inElem);
        this.stats.push({
            element: inElem.element,
            text: displayText,
            updater: updateFunc
        });
    }

    /*
        Update --------------------------------
    */

    update() {
        //STAT UPDATE -------------------
        this.stats.forEach(stat => {
            stat.element.textContent = stat.text + ": " + stat.updater();
        })

        
    }

    eventMouseMove(event) {
        this.view.overlayText.setAttribute("style", `left: ${event.clientX + 25}px; top: ${event.clientY - 75}px`);
    }

    /*
        Actions -------------------------------
    */

    debugToggleBGs(event) {
        this.#bToggle_ViewLayoutBG = !this.#bToggle_ViewLayoutBG;
        
        if(this.#bToggle_ViewLayoutBG) {
            App.appSingleton.view.panelHeader.classList.add(cssDebugBG);
            App.appSingleton.view.panelHeader.setAttribute("style", "background-color: #660000");
            App.appSingleton.view.panelMain.classList.add(cssDebugBG);
            App.appSingleton.view.panelMain.setAttribute("style", "background-color: #006600");
            App.appSingleton.view.panelFooter.classList.add(cssDebugBG);
            App.appSingleton.view.panelFooter.setAttribute("style", "background-color: #000066");
        }
        else {
            App.appSingleton.view.panelHeader.classList.remove(cssDebugBG);
            App.appSingleton.view.panelHeader.removeAttribute("style");
            App.appSingleton.view.panelMain.classList.remove(cssDebugBG);
            App.appSingleton.view.panelMain.removeAttribute("style");
            App.appSingleton.view.panelFooter.classList.remove(cssDebugBG);
            App.appSingleton.view.panelFooter.removeAttribute("style");
        }
    }

    debugToggleZoneCursorInfo(event) {
        this.#bToggle_ShowOverlays = !this.#bToggle_ShowOverlays;

        this.overlays.forEach(elem => {
            elem.classList.toggle("hidden");
        });
    }

    debugToggleVerbose() {
        this.#bToggle_Verbose = !this.#bToggle_Verbose;
    }

    debugRandomSwatch() {
        //MOBILE ONLY
        let p = PalettePicker.getPicker();
        let colorSpaceRect = p.view.spaceColor.getBoundingClientRect();
        let randMinRange = colorSpaceRect.y;
        let randMaxRange = colorSpaceRect.y + colorSpaceRect.height;
        let simClick = {clientX: colorSpaceRect.x + 25, clientY: randMinRange + (Math.random() * randMaxRange)};
        p.onClick_ColorSpace(simClick);

        console.log(`SimClick== X:${simClick.clientX} Y:${simClick.clientY}`);
    }

    debugRandomSwatchColors() {
        let p = PalettePicker.getPicker();
        let g = p.groups;

        for(let i = 0; i < g.length; i++) {
            let s = g[i].swatches;
            for(let s = 0; s < s.length; s++) {
                s.color = new PalettePicker.Color(Math.random() * 255, Math.random() * 255, Math.random() * 255, 255);
            }
        }

        p.updateGroupRender();
    }

    debugPushMsgBox(event) {
        let buttons = [];
        for(let left = Math.ceil(Math.random() * 10); left > 0; left--) {
            buttons.push(left + " LEFT");
        }

        let msg = App.appSingleton.appPushMsgBox("debug-forced" + Math.random(), "TEST", "TEST TEST TEST TEST", buttons, handlerPushMsgBox);
        console.log(`INDEX: ${msg} BUTTON COUNT: ${buttons.length}`);
    }

    debugCloseMsgBox() {
        try {
            console.log("Closing " + App.appSingleton.messages[0].id);
            App.appSingleton.appDestroyMsgBox(App.appSingleton.messages[0].id);
        } catch (err) {
            console.log("Nothing to close.");
        }
        
    }

    debugPushTimeTip() {
        App.appSingleton.appPushToolTip("debug-forced" + Math.random(), "<p>TEST TEST TEST TEST</p>", 3000);
    }

    //
    //

    onMove_NameSpace(event) {
        let debugString = "<h3>NAME ZONE ----------</h3>";

        // --------- Markers
        let pos = Util.localCoords(PalettePicker.getPicker().view.spaceName, event);
        debugString += `<p>X:${Math.floor(pos.x)} Y:${Math.floor(pos.y)}</p>`;

        let styleStr = 
        `position: absolute; left: ${pos.x}px; top: 0px`; 
        this.view.nameZoneXMarker.setAttribute("style", styleStr);

        styleStr = 
        `position: absolute; top: ${pos.y}px; left: 0px`; 
        this.view.nameZoneYMarker.setAttribute("style", styleStr);

        this.view.overlayText.innerHTML = debugString;
    }

    onMove_ColorSpace(event) {
        let debugString = "<h3>COLOR ZONE ----------</h3>";

        // --------- Markers
        let pos = Util.localCoords(PalettePicker.getPicker().view.spaceColor, event);
        debugString += `<p>X:${Math.floor(pos.x)} Y:${Math.floor(pos.y)}</p>`;
        //PalettePicker.getPicker().view.spaceColor.getBoundingClientRect();

        let styleStr = 
        `position: absolute; left: ${pos.x}px; top: 0px`; 
        this.view.colorZoneXMarker.setAttribute("style", styleStr);

        styleStr = 
        `position: absolute; top: ${pos.y}px; left: 0px`; 
        this.view.colorZoneYMarker.setAttribute("style", styleStr);

        this.view.overlayText.innerHTML = debugString;
    }

    //
    //

    get bVerbose() {return this.#bToggle_Verbose;}
}

function handlerPushMsgBox(event, index) {
    console.log(`'${event.msgBoxID}' MSGBOX RESULT: ${index}`);
    App.appSingleton.appDestroyMsgBox(event.msgBoxID);
}

function statUpdateMsgBoxCounter() {
    return App.appSingleton.messages.length;
}

function statUpdateMsgBoxID() {
    return App.appSingleton.activeMsgBoxID;
}

function statUpdateToolTipCounter() {
    return App.appSingleton.tooltips.length;
}

function doASave() {
    PalettePicker.getPicker().save("DEBUG PALETTE", true);
}

function doALoad() {
    PalettePicker.getPicker().load("DEBUG PALETTE");
}

function clearSeshPalette() {
    sessionStorage.removeItem("TEMP");
}