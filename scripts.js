import * as App from "./app.js";

document.addEventListener("DOMContentLoaded", () => {
    //Hide the JS warning as we have javascript
    document.querySelector("#app_js-notice").innerHTML = "<h3>Loading</h3>";

    App.launchApp();
})