//const lambdaUrl = 'https://ymlnd7bv734xhjayhiak4dag4y0vaboc.lambda-url.us-east-1.on.aws/';
const lambdaUrl = 'https://d255ihamyc0a6f.cloudfront.net/feedback2';
                              // path to where Lambda lives on the remote AWS server
      //above calls feedback2 lambda function which passes vars from html to feedback.json
 
//const sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11);
const sessionId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const startTime = new Date().toISOString();
let countryName = "Unknown";
let hasSubmitted = false;
let copied = "";

async function initSession() {
          // Look up the visitor's country using a 3rd party api and grab some other variables
                     //old way of fetching without try catch, don't do it this way, see my note about ad blocker
    //const response = await fetch('https://ipinfo.io/json');
    //const data = await response.json();
    //countryName = new Intl.DisplayNames(['en'], { type: 'region' }).of(data.country);

/*
I asked AI to review this script and it came back with a note about ad blocker, something i did now know.
If a user's ad blocker blocks this request, fetch() will fail with a network error. If we don't catch that error,
it will crash the script and stop the rest of the code from running. By catching the error and passing the value 'unknown',
back to the the rest of the script, we ensure that any downstream code expecting text will always receive a valid string  
instead of crashing on missing data.

note that this only applies to fetching third party apis and not to internal fetch requests on our own server.
       ps: i usually don't use try and catch, to keep code uncluttered but here this is a valuable lesson learned.
also perhaps a brief mention to the user disclosing that we are collecting country data (which is not really personal data)
 so as to adhere to GDPR regulations.
*/

        // proper way, but i use just the catch method instead of try catch, which is ok to do                    
  countryName = await fetch('https://ipinfo.io/json')
  .then(response => {
    if (!response.ok) throw new Error();
    return response.json();
  })
  .then(data => new Intl.DisplayNames(['en'], { type: 'region' }).of(data.country) || 'Unknown')
  .catch(() => 'Unknown');   //using catch method returns unknown instead of undefined on failure, no need for try block here

          //then construct a payload with all needed variables to be passed to Lambda
    const payload = {
        sessionId: sessionId,
        date: startTime,
        country: countryName,
        //page: typeof pg_name !== 'undefined' ? pg_name : 'unknown'
        page: pg_name
    };
          //now we pass above vars to json file referenced in our lambda, this is a record insert
    try {
        await fetch(lambdaUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)  //pass above payload
        });
        hasSubmitted = true; // boolean kicks in, Now safe to track leaves
    } catch (error) {
        console.error("Init error:", error);
    }
}

// Kick above off immediately
initSession();

// Exit event grabs end time when user leaves page - using existing session it updates leave time
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && hasSubmitted) {  //while both conditions are true x out will trigger leave time + duration
        const leaveTime = new Date().toISOString();

        // --- Calculate duration on page, in seconds ---
        const startMs = new Date(startTime).getTime();
        const leaveMs = new Date(leaveTime).getTime();
        const durationSeconds = Math.round((leaveMs - startMs) / 1000);

        const exitPayload = {
            sessionId: sessionId,   //grabs existing session created in first step above so we can update the original insert record
            leaveTime: leaveTime,
            country: countryName,
            copied,
            duration: durationSeconds    // does math to calc duration on page
        };
                 // below is the record update (it is not a new insert)
        fetch(lambdaUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' }, //use this so options preflight does not occur making fetch 2 steps
            body: JSON.stringify(exitPayload),
            keepalive: true    // keep alive long enough to register leavetime hit
        }).catch(err => console.error("Exit update error:", err));
    }
});

     // add key down listener, optional
          document.addEventListener('keydown', function(event) {
              // Check for Ctrl + U (Windows/Linux) or Cmd + Option + U (Mac)
          const isCtrlU = event.ctrlKey && event.key.toLowerCase() === 'u';
          const isMacViewSource = event.metaKey && event.altKey && event.key.toLowerCase() === 'u';
          const pressedSource = " ";

          if (isCtrlU || isMacViewSource) {  //if either or is true then pass the pressesSource var to feedback.json
                  //create new payload
          const exitPayload2 = {
             sessionId: sessionId,   //grabs existing session
             pressedSource : "ctrl u", //if user presses ctrl u then pass it in to pressedSource var
             country: countryName,
             };
                          // then pass new payload to lambda
          fetch(lambdaUrl, {
          method: 'POST',
          //headers: { 'Content-Type': 'application/json' },  //this content type fires a preflight request and browser kills 2nd step
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify(exitPayload2),
          keepalive: true    // keep alive long enough to register leavetime hit
          }).catch(err => console.error("Exit update error:", err));

            }
          });  

     // add copy listener
          document.addEventListener("copy", () => {
  console.log("copy fired", window.getSelection().toString());
  const copiedText = window.getSelection().toString().slice(0, 500);
  if (!copiedText) return;
  copied = copiedText;

          //document.addEventListener("copy", (event) => {
          //const copiedText = window.getSelection().toString();
          //const copied = " ";
          
          const exitPayload3 = {
             sessionId: sessionId,   //grabs existing session
             copied : copiedText,
             country: countryName,
             };
                          // then pass new payload to lambda
          fetch(lambdaUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify(exitPayload3),
          keepalive: true    // keep alive long enough to register leavetime hit
          }).catch(err => console.error("Exit update error:", err));

           // }

         });
