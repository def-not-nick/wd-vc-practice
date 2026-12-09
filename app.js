import * as PalettePicker from "./picker.js";
import * as Util from "./util.js";
import * as Debug from "./debug.js";

export class AppState {
    #activeMessageId = "";

    constructor() {
        if(appSingleton !== null)
        {
            console.error("Attempted reinitalization of the app!");
            return;
        }

        //Select all of our relevant elements
        this.view = {
            //Panels
            panelHeader: document.querySelector("body > nav"),
            panelMain: document.querySelector("body > main"),
            panelFooter: document.querySelector("body > footer"),

            //Aux Elements
            cursor: document.querySelector("#app_cursor"),
            overlays: document.querySelector("#app_overlays"),
            msgBox: document.querySelector("#app_msg-box"),
            msgBoxTitle: document.querySelector("#app_msg-box-title"),
            msgBoxText: document.querySelector("#app_msg-box-text"),
            msgBoxButtonsPanel: document.querySelector("#app_msg-box-buttons"),
            toolTip: document.querySelector("#app_tooltip")
        };

        this.messages = [];
        this.tooltips = [];
        this.updateMsgBox();
        this.updateTooltip();

        //
        //

        // --------- UPDATE SETUP
        setInterval(() => {this.tick();}, 32); // 30 fps

        // --------- EVENT SETUP
        document.addEventListener("mousemove", (event) => {this.eventMouseMove(event)});

        // --------- FINALIZATIONS
        PalettePicker.initPicker(this);

        this.debug = new Debug.DebugState(this);
        console.log("Initalized.");

        //Now remove the JS warning/loading screen
        document.querySelector("#app_js-notice").remove();
    }

    /*
        MSGBOXS -----------------------
    */

    get activeMsgBoxID() {
        return this.#activeMessageId;
    }

    appPushMsgBox(boxID, header, text, buttons, handler = null) {
        let elem = this.messages.push(new MsgBox(this, boxID, header, text, buttons, handler));
        this.updateMsgBox();
        return elem;
    }

    appInsertMsgBox(beforeBoxID, thisBoxID, header, text, buttons, handler = null) {
        let targetIndex = 0;
        for(targetIndex = 0; targetIndex < this.messages.length; targetIndex++) {
            if(this.messages[targetIndex].id === beforeBoxID) {
                let splice = this.messages.splice(targetIndex);
                this.messages.push(new MsgBox(this, thisBoxID, header, text, buttons, handler));
                this.messages.concat(splice);
                break;
            }
        }

        this.updateMsgBox();
    }

    appDestroyMsgBox(boxID) {
        for(let i = 0; i < this.messages.length; i++) {
            if(this.messages[i].id === boxID) {
                this.messages.splice(i, 1);
                this.updateMsgBox();
                break;
            }
        }
    }

    /*
        TOOLTIPS -----------------------
    */

   appPushToolTip(inID, content, holdTime = 0) {
        this.tooltips.push(new ToolTip(inID, content));

        if(holdTime > 0) {
            setTimeout(() => {this.appDestroyToolTip(inID);}, holdTime);
        }

        this.updateTooltip();
   }

   appDestroyToolTip(inID) {
        for(let i = 0; i < this.tooltips.length; i++) {
            if(this.tooltips[i].id === inID) {
                this.tooltips[i].element.remove();
                this.tooltips.splice(i, 1);
                //this.updateTooltip();
            }
        }
   }

    // Funcs

    tick() {
        PalettePicker.tickPicker();
    }

    // Updates the message box element to the next msg in the stack.
    updateMsgBox() {
        if(this.messages.length === 0) {
            this.view.msgBox.setAttribute("style", "display: none");
            this.#activeMessageId = undefined;
            return;
        }
        else if(this.#activeMessageId !== this.messages[0].id) {
            let curMsg = this.messages[0];
            this.#activeMessageId = curMsg.id;

            this.view.msgBox.setAttribute("style", "display: unset");

            //Clear the buttons
            this.view.msgBoxButtonsPanel.innerHTML = "";

            //Set up
            this.view.msgBoxTitle.textContent = curMsg.title;
            this.view.msgBoxText.innerHTML = curMsg.msg;
            
            curMsg.buttons.forEach(element => {
                this.view.msgBoxButtonsPanel.appendChild(element);
            });
        }
    }

    updateTooltip() {
        this.tooltips.forEach(tip => {
            if(tip.element === null) {
                tip.element = document.createElement("div");
                tip.element.setAttribute("id", tip.id);
                tip.element.classList.add("tooltip-sub");
                tip.element.innerHTML = tip.innerHTML;

                this.view.toolTip.appendChild(tip.element);
            }
        });
    }

    /*
        EVENTS -------------------------------
    */

    eventMouseMove(event) {
        // ----- TOOLTIP
        this.view.toolTip.setAttribute("style", "left: " + (event.clientX + 15) + "px; top: " + (event.clientY + 15) + "px")
        this.view.cursor.setAttribute("style", "left:" + (event.clientX - (25 / 2)) + "px; top: " + (event.clientY - (25/2)) + "px");
    }

    verboseLog(msg) {
        if(this.debug !== null && this.debug.bVerbose)
            console.log(msg);
    }
}

export let appSingleton = null;

export function launchApp() {
    appSingleton = new AppState;
}

//
// App ELEMENTS
//

const Buttons_YesNo = ["Yes", "No"];
const Buttons_YesNoCancel = ["Yes", "No", "Cancel"];
class MsgBox {
    #boxID = "";
    #title = "";
    #text = "";
    #buttons = [];
    #handler = null;
    #app = null;

    constructor(app, inID, inTitle, inText, inBtns, inHandler) {
        // Vars
        this.#app = app;
        this.#boxID = inID;
        this.#title = inTitle;
        this.#text = inText;
        this.#handler = inHandler;
        
        // Construct Buttons
        for(let i = 0; i < inBtns.length; i++) {
            let btnElement = document.createElement("button");
            btnElement.textContent = inBtns[i];
            btnElement.addEventListener("click", (event) => {
                event.msgBoxID = this.#boxID;
                this.#handler(event, i);
            })

            this.#buttons.push(btnElement);
        }
    }

    get title() {
        return this.#title;
    }

    get msg() {
        return this.#text;
    }

    get id() {
        return this.#boxID;
    }

    get buttons() {
        return this.#buttons;
    }
}

class ToolTip {
    #tipID = ""
    #HTMLContent = ""
    #timeoutHandler = null

    constructor(inID, inContent) {
        this.#tipID = inID;
        this.#HTMLContent = inContent;

        this.element = null; //The owning sub-div for this tip
    }

    get id() {
        return this.#tipID;
    }

    get innerHTML() {
        return this.#HTMLContent;
    }

    get timeoutHandler() {
        return this.#timeoutHandler;
    }

    set timeoutHandler(x) {
        if(this.#timeoutHandler !== null) return; //Only one timeout at a time please.
        this.#timeoutHandler = x;
    }
}