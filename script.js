
// ======================================
// STUDYFUEL - SMART STUDY PLANNER
// COMPLETE INTEGRATED JAVASCRIPT
// ======================================


// ======================================
// GLOBAL VARIABLES
// ======================================

let alertsEnabled = false;
let latestTimetable = [];
let reminderInterval = null;
let firedReminders = new Set();
let audioContext = null;

let completedSessionIds = new Set();
let progressStorageKey = "";
let currentSubjects = [];


// ======================================
// ADD ANOTHER SUBJECT
// ======================================

function addSubject() {

    const subjectList = document.getElementById("subjectList");

    const subjectRow = document.createElement("div");

    subjectRow.className = "subject-row";

    subjectRow.innerHTML = `
        <div class="row align-items-end">

            <div class="col-md-7 mb-3">
                <label class="form-label">Subject Name</label>

                <input type="text"
                       class="form-control subject-name"
                       placeholder="Example: Java">
            </div>

            <div class="col-md-5 mb-3">
                <label class="form-label">Priority Level</label>

                <select class="form-select subject-priority">
                    <option value="3">Difficult</option>
                    <option value="2" selected>Medium</option>
                    <option value="1">Easy</option>
                </select>
            </div>

        </div>

        <button type="button"
                class="remove-btn"
                onclick="removeSubject(this)">
            ✕ Remove Subject
        </button>
    `;

    subjectList.appendChild(subjectRow);
}


// ======================================
// REMOVE SUBJECT
// ======================================

function removeSubject(button) {

    const subjectList = document.getElementById("subjectList");

    if (subjectList.children.length <= 1) {

        showError("You must keep at least one subject!");

        return;
    }

    button.closest(".subject-row").remove();

    clearError();
}


// ======================================
// SHOW ERROR MESSAGE
// ======================================

function showError(message) {

    document.getElementById("errorMessage").textContent = message;
}


// ======================================
// CLEAR ERROR MESSAGE
// ======================================

function clearError() {

    document.getElementById("errorMessage").textContent = "";
}


// ======================================
// FORMAT TIME
// ======================================

function formatTime(minutes) {

    const hours = Math.floor(minutes / 60);

    const mins = minutes % 60;

    const date = new Date(2000, 0, 1, hours, mins);

    return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit"
    });
}


// ======================================
// FORMAT STUDY DURATION
// ======================================

function formatStudyDuration(minutes) {

    const hours = Math.floor(minutes / 60);

    const mins = minutes % 60;

    return hours + "h " + mins + "m";
}


// ======================================
// GENERATE STUDY SCHEDULE
// ======================================

function generateSchedule() {

    clearError();

    // GET ALL SUBJECTS

    const subjectNames =
        document.querySelectorAll(".subject-name");

    const subjectPriorities =
        document.querySelectorAll(".subject-priority");

    const subjects = [];

    for (let i = 0; i < subjectNames.length; i++) {

        const name = subjectNames[i].value.trim();

        const priority = Number(subjectPriorities[i].value);

        if (!name) {

            showError("Please enter a name for every subject!");

            subjectNames[i].focus();

            return;
        }

        subjects.push({
            name: name,
            priority: priority,
            minutes: 0
        });

    }


    // GET STUDY SETTINGS

    const startTime =
        document.getElementById("startTime").value;

    const studyHours =
        Number(document.getElementById("studyHours").value);

    const sessionTime =
        Number(document.getElementById("sessionTime").value);

    const breakTime =
        Number(document.getElementById("breakTime").value);


    // VALIDATION

    if (!startTime) {

        showError("Please select your study start time!");

        return;
    }

    if (!studyHours || studyHours < 1 || studyHours > 12) {

        showError("Please enter study hours between 1 and 12!");

        return;
    }

    if (!sessionTime || !breakTime) {

        showError("Please select your session and break duration!");

        return;
    }


    // CONVERT HOURS INTO MINUTES

    const totalMinutes = Math.round(studyHours * 60);


    // CALCULATE TOTAL PRIORITY

    const totalPriority = subjects.reduce(
        (sum, subject) => sum + subject.priority,
        0
    );


    // PRIORITY-BASED TIME DISTRIBUTION

    let distributedMinutes = 0;

    subjects.forEach((subject, index) => {

        let allocatedMinutes;

        if (index === subjects.length - 1) {

            allocatedMinutes =
                totalMinutes - distributedMinutes;

        } else {

            allocatedMinutes = Math.floor(
                (totalMinutes * subject.priority) / totalPriority
            );

        }

        subject.minutes = allocatedMinutes;

        distributedMinutes += allocatedMinutes;

    });


    // CREATE STUDY SESSIONS

    const sessions = [];

    subjects.forEach(subject => {

        let remainingMinutes = subject.minutes;

        while (remainingMinutes > 0) {

            const duration = Math.min(
                sessionTime,
                remainingMinutes
            );

            sessions.push({

                name: subject.name,

                duration: duration,

                isBreak: false

            });

            remainingMinutes -= duration;

        }

    });


    // CREATE TIMETABLE

    let [hours, minutes] = startTime.split(":").map(Number);

    let currentTime = hours * 60 + minutes;

    const timetable = [];

    sessions.forEach((session, index) => {

        const start = currentTime;

        const end = start + session.duration;

        timetable.push({

            name: session.name,

            start: start,

            end: end,

            duration: session.duration,

            isBreak: false

        });

        currentTime = end;


        // ADD BREAK BETWEEN SESSIONS

        if (index !== sessions.length - 1) {

            timetable.push({

                name: "☕ Break Time",

                start: currentTime,

                end: currentTime + breakTime,

                duration: breakTime,

                isBreak: true

            });

            currentTime += breakTime;

        }

    });


    // ASSIGN UNIQUE SESSION IDs

    timetable.forEach((item, index) => {

        item.id = String(index);

    });


    // SAVE CURRENT SCHEDULE

    latestTimetable = timetable;

    currentSubjects = subjects;


    // PREPARE DASHBOARD STORAGE

    const today = new Date().toLocaleDateString("en-CA");

    const scheduleFingerprint = JSON.stringify(

        timetable.map(item => ({

            name: item.name,

            start: item.start,

            duration: item.duration,

            isBreak: item.isBreak

        }))

    );

    progressStorageKey =
        "studyfuel-progress-" +
        today + "-" +
        scheduleFingerprint;


    // LOAD SAVED PROGRESS

    completedSessionIds = new Set();

    try {

        const savedProgress = JSON.parse(

            localStorage.getItem(progressStorageKey) || "[]"

        );

        completedSessionIds = new Set(

            savedProgress.map(String)

        );

    } catch (error) {

        console.warn("Unable to load saved progress:", error);

    }


    // UPDATE DASHBOARD

    updateDashboard(latestTimetable, currentSubjects);


    // RESTART REMINDERS IF ENABLED

    if (alertsEnabled) {

        scheduleReminders(latestTimetable);

    }


    // DISPLAY TIMETABLE

    displaySchedule(
        timetable,
        subjects,
        totalMinutes
    );

}


// ======================================
// DISPLAY GENERATED SCHEDULE
// ======================================

function displaySchedule(
    timetable,
    subjects,
    totalMinutes,
    shouldScroll = true
) {

    const output =
        document.getElementById("scheduleOutput");

    output.innerHTML = "";


    // SUMMARY

    const summary = document.createElement("div");

    summary.className = "schedule-summary";

    const heading = document.createElement("h3");

    heading.textContent = "🎉 Your Study Plan is Ready!";

    const total = document.createElement("p");

    total.textContent =
        "Total Study Time: " + totalMinutes + " minutes";

    summary.appendChild(heading);

    summary.appendChild(total);

    output.appendChild(summary);


    // SUBJECT ALLOCATION

    const allocationHeading = document.createElement("h4");

    allocationHeading.textContent =
        "📊 Priority-Based Time Distribution";

    output.appendChild(allocationHeading);


    subjects.forEach(subject => {

        const allocation = document.createElement("div");

        allocation.className = "allocation-card";

        allocation.textContent =
            subject.name + " — " +
            subject.minutes + " minutes";

        output.appendChild(allocation);

    });


    // TIMETABLE HEADING

    const timetableHeading = document.createElement("h4");

    timetableHeading.textContent =
        "📅 Your Daily Timetable";

    output.appendChild(timetableHeading);


    // DISPLAY EACH SESSION

    timetable.forEach((item, index) => {

        const card = document.createElement("div");

        card.className = item.isBreak
            ? "schedule-card break-card"
            : "schedule-card";


        // SESSION TITLE

        const title = document.createElement("h5");

        title.textContent = item.isBreak
            ? "☕ Break Time"
            : "📚 " + item.name;


        // SESSION TIME

        const time = document.createElement("p");

        time.textContent =
            formatTime(item.start) + " - " +
            formatTime(item.end);


        // SESSION DURATION

        const duration = document.createElement("p");

        duration.textContent =
            item.duration + " minutes";


        // SESSION NUMBER

        const sessionNumber = document.createElement("small");

        sessionNumber.textContent = item.isBreak
            ? "Take a short rest!"
            : "Study Session " +
              timetable.slice(0, index + 1)
                  .filter(x => !x.isBreak).length;


        card.appendChild(title);

        card.appendChild(time);

        card.appendChild(duration);

        card.appendChild(sessionNumber);


        // COMPLETE SESSION BUTTON

        if (!item.isBreak) {

            const completeButton =
                document.createElement("button");

            completeButton.type = "button";

            completeButton.className =
                "complete-session-btn";

            const isCompleted =
                completedSessionIds.has(item.id);

            completeButton.textContent = isCompleted
                ? "✓ Completed"
                : "Mark as Completed";

            if (isCompleted) {

                completeButton.classList.add("completed");

                completeButton.disabled = true;

            }

            completeButton.onclick = function () {

                completeStudySession(item.id);

            };

            card.appendChild(completeButton);

        }

        output.appendChild(card);

    });


    // SCROLL TO SCHEDULE

    if (shouldScroll) {

        document.getElementById("schedule").scrollIntoView({

            behavior: "smooth"

        });

    }

}


// ======================================
// DASHBOARD - COMPLETE STUDY SESSION
// ======================================

function completeStudySession(sessionId) {

    if (completedSessionIds.has(sessionId)) {

        return;
    }

    completedSessionIds.add(sessionId);


    // SAVE PROGRESS

    try {

        localStorage.setItem(

            progressStorageKey,

            JSON.stringify([...completedSessionIds])

        );

    } catch (error) {

        console.warn("Could not save study progress:", error);

    }


    // UPDATE DASHBOARD

    updateDashboard(
        latestTimetable,
        currentSubjects
    );


    // UPDATE TIMETABLE BUTTONS

    const totalMinutes = latestTimetable

        .filter(item => !item.isBreak)

        .reduce(
            (sum, item) => sum + item.duration,
            0
        );

    displaySchedule(

        latestTimetable,

        currentSubjects,

        totalMinutes,

        false

    );

}


// ======================================
// DASHBOARD - UPDATE PROGRESS
// ======================================

function updateDashboard(timetable, subjects) {

    const studySessions = timetable.filter(

        item => !item.isBreak

    );


    // TOTAL STUDY TIME

    const totalMinutes = studySessions.reduce(

        (sum, item) => sum + item.duration,

        0

    );


    // COMPLETED SESSIONS

    const completedSessions = studySessions.filter(

        item => completedSessionIds.has(item.id)

    );


    // COMPLETED MINUTES

    const completedMinutes = completedSessions.reduce(

        (sum, item) => sum + item.duration,

        0

    );


    // REMAINING TIME

    const remainingMinutes = Math.max(

        0,

        totalMinutes - completedMinutes

    );


    // PROGRESS PERCENTAGE

    const percentage = totalMinutes > 0

        ? Math.round(
            (completedMinutes / totalMinutes) * 100
          )

        : 0;


    // UPDATE STATISTICS

    document.getElementById(
        "totalStudyHours"
    ).textContent = formatStudyDuration(totalMinutes);


    document.getElementById(
        "completedSessions"
    ).textContent = completedSessions.length;


    document.getElementById(
        "remainingStudyTime"
    ).textContent = formatStudyDuration(remainingMinutes);


    document.getElementById(
        "dailyProgress"
    ).textContent = percentage + "%";


    // UPDATE PROGRESS BAR

    const progressBar = document.getElementById(
        "overallProgressBar"
    );

    progressBar.style.width = percentage + "%";

    progressBar.setAttribute(
        "aria-valuenow",
        percentage
    );


    document.getElementById(
        "progressLabel"
    ).textContent = percentage + "% Completed";


    // UPDATE DATE

    document.getElementById(
        "dashboardDate"
    ).textContent =

        "📅 " + new Date().toLocaleDateString("en-IN", {

            weekday: "long",

            day: "numeric",

            month: "short",

            year: "numeric"

        });


    // MOTIVATIONAL MESSAGE

    const motivation = document.getElementById(
        "motivationMessage"
    );

    if (percentage === 100) {

        motivation.textContent =
            "🏆 Amazing! You completed your entire study goal today!";

    } else if (percentage >= 75) {

        motivation.textContent =
            "🔥 Almost there! Keep going and finish strong!";

    } else if (percentage >= 40) {

        motivation.textContent =
            "💪 Great progress! You are moving towards your goal!";

    } else if (percentage > 0) {

        motivation.textContent =
            "🌟 Good start! Keep building your study momentum!";

    } else {

        motivation.textContent =
            "🌱 Your progress starts with one study session!";

    }


    // SUBJECT-WISE PROGRESS

    const subjectContainer = document.getElementById(
        "subjectProgressList"
    );

    subjectContainer.innerHTML = "";


    subjects.forEach(subject => {

        const subjectSessions = studySessions.filter(

            item => item.name === subject.name

        );


        // TOTAL SUBJECT TIME

        const subjectTotal = subjectSessions.reduce(

            (sum, item) => sum + item.duration,

            0

        );


        // COMPLETED SUBJECT TIME

        const subjectCompleted = subjectSessions

            .filter(item => completedSessionIds.has(item.id))

            .reduce(
                (sum, item) => sum + item.duration,
                0
            );


        // SUBJECT PERCENTAGE

        const subjectPercentage = subjectTotal > 0

            ? Math.round(
                (subjectCompleted / subjectTotal) * 100
              )

            : 0;


        // CREATE PROGRESS ELEMENT

        const item = document.createElement("div");

        item.className = "subject-progress-item";


        // SUBJECT NAME AND PERCENTAGE

        const info = document.createElement("div");

        info.className = "subject-progress-info";


        const name = document.createElement("span");

        name.textContent = "📘 " + subject.name;


        const value = document.createElement("span");

        value.textContent = subjectPercentage + "%";


        info.appendChild(name);

        info.appendChild(value);


        // PROGRESS BAR

        const track = document.createElement("div");

        track.className = "subject-progress-track";


        const fill = document.createElement("div");

        fill.className = "subject-progress-fill";

        fill.style.width = subjectPercentage + "%";


        track.appendChild(fill);


        // COMPLETED TIME

        const details = document.createElement("small");

        details.textContent =

            formatStudyDuration(subjectCompleted) +

            " completed out of " +

            formatStudyDuration(subjectTotal);

        details.style.color = "#9995ad";

        details.style.fontSize = "11px";


        // ADD TO CONTAINER

        item.appendChild(info);

        item.appendChild(track);

        item.appendChild(details);

        subjectContainer.appendChild(item);

    });

}


// ======================================
// STUDYFUEL SMART REMINDER SYSTEM
// ======================================


// ENABLE STUDY REMINDERS

async function enableStudyAlerts() {

    if (!("Notification" in window)) {

        alert("Your browser does not support notifications.");

        return;
    }


    // REQUEST PERMISSION

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {

        alert("Please allow notifications to receive study reminders.");

        return;
    }


    // ENABLE SOUND

    const AudioContextClass =

        window.AudioContext || window.webkitAudioContext;


    if (AudioContextClass) {

        if (!audioContext) {

            audioContext = new AudioContextClass();

        }

        if (audioContext.state === "suspended") {

            await audioContext.resume();

        }

    }


    // ENABLE ALERTS

    alertsEnabled = true;


    const button = document.getElementById(
        "enableAlertsBtn"
    );


    if (button) {

        button.textContent =
            "✓ Study Reminders Enabled";

        button.classList.add("enabled");

    }


    if (latestTimetable.length > 0) {

        scheduleReminders(latestTimetable);

        alert("Study reminders are now enabled!");

    } else {

        alert(
            "Reminders enabled! Generate your study schedule next."
        );

    }

}


// ======================================
// PLAY NOTIFICATION SOUND
// ======================================

function playReminderSound() {

    if (!audioContext || audioContext.state !== "running") {

        return;
    }


    const oscillator = audioContext.createOscillator();

    const gain = audioContext.createGain();


    oscillator.connect(gain);

    gain.connect(audioContext.destination);


    oscillator.type = "sine";

    oscillator.frequency.value = 880;


    gain.gain.setValueAtTime(

        0.15,

        audioContext.currentTime

    );


    gain.gain.exponentialRampToValueAtTime(

        0.001,

        audioContext.currentTime + 0.35

    );


    oscillator.start();

    oscillator.stop(
        audioContext.currentTime + 0.35
    );

}


// ======================================
// SHOW STUDY NOTIFICATION
// ======================================

function showStudyNotification(item) {

    const isBreak = item.isBreak;


    const title = isBreak

        ? "☕ StudyFuel - Break Time!"

        : "📚 StudyFuel - Time to Study!";


    const message = isBreak

        ? "Your study session is complete. Take a refreshing break!"

        : "Time to focus on " + item.name + ". Let's get started!";


    // BROWSER NOTIFICATION

    if (Notification.permission === "granted") {

        const notification = new Notification(title, {

            body: message,

            tag: "studyfuel-" + item.reminderId

        });


        notification.onclick = function () {

            window.focus();

            notification.close();

        };

    }


    // SOUND

    playReminderSound();


    // VIBRATION

    if ("vibrate" in navigator) {

        navigator.vibrate([200, 100, 200]);

    }


    console.log("StudyFuel reminder:", message);

}


// ======================================
// SCHEDULE AUTOMATIC REMINDERS
// ======================================

function scheduleReminders(timetable) {

    // CLEAR OLD REMINDER CHECKER

    if (reminderInterval) {

        clearInterval(reminderInterval);

        reminderInterval = null;

    }


    firedReminders.clear();


    const now = new Date();


    // CONVERT TIMETABLE INTO REAL DATES

    const reminders = timetable.map((item, index) => {

        const reminderDate = new Date();


        const hours = Math.floor(item.start / 60);

        const minutes = item.start % 60;


        reminderDate.setHours(

            hours,

            minutes,

            0,

            0

        );


        return {

            ...item,

            reminderAt: reminderDate.getTime(),

            reminderId: Date.now() + "-" + index

        };

    });


    // UPCOMING REMINDERS

    const upcoming = reminders.filter(

        item => item.reminderAt > now.getTime()

    );


    console.log(

        "StudyFuel: Upcoming reminders:",

        upcoming.length

    );


    if (upcoming.length === 0) {

        console.log(
            "No upcoming reminders. Choose a future start time."
        );

        return;

    }


    // CHECK EVERY SECOND

    reminderInterval = setInterval(() => {

        const currentTime = Date.now();


        reminders.forEach(item => {

            const isDue =

                currentTime >= item.reminderAt &&

                currentTime <= item.reminderAt + 120000;


            if (

                isDue &&

                !firedReminders.has(item.reminderId)

            ) {

                firedReminders.add(item.reminderId);

                showStudyNotification(item);

            }

        });


        // STOP WHEN ALL REMINDERS ARE FINISHED

        const allFinished = reminders.every(item =>

            firedReminders.has(item.reminderId) ||

            currentTime > item.reminderAt + 120000

        );


        if (allFinished) {

            clearInterval(reminderInterval);

            reminderInterval = null;

        }

    }, 1000);

}


// ======================================
// INITIALIZE DASHBOARD
// ======================================

document.addEventListener(
    "DOMContentLoaded",
    function () {

        const dateElement = document.getElementById(
            "dashboardDate"
        );


        if (dateElement) {

            dateElement.textContent =

                "📅 " + new Date().toLocaleDateString("en-IN", {

                    weekday: "long",

                    day: "numeric",

                    month: "short",

                    year: "numeric"

                });

        }

    }
);


// ======================================
// MAKE FUNCTIONS AVAILABLE TO HTML
// ======================================

window.addSubject = addSubject;

window.removeSubject = removeSubject;

window.generateSchedule = generateSchedule;

window.enableStudyAlerts = enableStudyAlerts;

window.completeStudySession = completeStudySession;


// ================================
// STUDYFUEL FOCUS TIMER
// ================================

let timerInterval = null;
let selectedMode = "focus";
let remainingSeconds = 25 * 60;
let totalSeconds = 25 * 60;
let timerRunning = false;

const timerModes = {
    focus: 25 * 60,
    short: 5 * 60,
    long: 15 * 60
};

// Display timer
function updateTimerDisplay() {
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    document.getElementById("timerDisplay").textContent =
        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0");

    const progress =
        ((totalSeconds - remainingSeconds) / totalSeconds) * 100;

    document.getElementById("timerProgressBar").style.width =
        progress + "%";
}

// Change timer mode
function setTimerMode(mode) {
    if (!timerModes[mode]) return;

    clearInterval(timerInterval);
    timerRunning = false;

    selectedMode = mode;
    totalSeconds = timerModes[mode];
    remainingSeconds = totalSeconds;

    document.getElementById("timerStatus").textContent =
        mode === "focus" ? "Ready to focus?" :
        mode === "short" ? "Take a short break!" :
        "Enjoy your long break!";

    document.getElementById("startTimerBtn").textContent = "Start";

    document.querySelectorAll(".timer-mode").forEach(button => {
        button.classList.remove("active");
    });

    const activeButton = {
        focus: 0,
        short: 1,
        long: 2
    };

    document.querySelectorAll(".timer-mode")[
        activeButton[mode]
    ].classList.add("active");

    updateTimerDisplay();
}

// Start timer
function startTimer() {
    if (timerRunning) return;

    timerRunning = true;

    document.getElementById("startTimerBtn").textContent = "Running";
    document.getElementById("timerStatus").textContent =
        selectedMode === "focus" ? "Stay focused! 💜" : "Relax and recharge!";

    timerInterval = setInterval(() => {
        if (remainingSeconds > 0) {
            remainingSeconds--;
            updateTimerDisplay();
        } else {
            finishTimer();
        }
    }, 1000);
}

// Pause timer
function pauseTimer() {
    clearInterval(timerInterval);
    timerRunning = false;

    document.getElementById("startTimerBtn").textContent = "Resume";
    document.getElementById("timerStatus").textContent = "Timer paused";
}

// Reset timer
function resetTimer() {
    clearInterval(timerInterval);
    timerRunning = false;

    remainingSeconds = totalSeconds;

    document.getElementById("startTimerBtn").textContent = "Start";
    document.getElementById("timerStatus").textContent = "Ready to focus?";

    updateTimerDisplay();
}

// Timer completed
function finishTimer() {
    clearInterval(timerInterval);
    timerRunning = false;

    remainingSeconds = 0;
    updateTimerDisplay();

    document.getElementById("startTimerBtn").textContent = "Start";
    document.getElementById("timerStatus").textContent =
        "Session completed! 🎉";

    // Play completion sound
    try {
        const audioContext = new (window.AudioContext ||
            window.webkitAudioContext)();

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.frequency.value = 800;
        gain.gain.value = 0.15;

        oscillator.start();

        oscillator.stop(audioContext.currentTime + 0.6);
    } catch (error) {
        console.log("Sound unavailable:", error);
    }

    // Browser notification
    if ("Notification" in window &&
        Notification.permission === "granted") {

        new Notification("StudyFuel Reminder 🎉", {
            body: selectedMode === "focus"
                ? "Great job! Your focus session is complete."
                : "Your break is complete. Ready for another session?"
        });
    }

    alert(
        selectedMode === "focus"
            ? "Amazing! Your focus session is complete. Take a break! 💜"
            : "Break completed! Ready to study again? 📚"
    );
}

// Initialize timer
document.addEventListener("DOMContentLoaded", function () {
    updateTimerDisplay();
});
