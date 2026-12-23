// Toasts and the confirmation dialog defined in index.html.

let toastTimer;

export function toast(message, error = false) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.className = `visible${error ? " error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(
    () => {
      element.className = "";
    },
    error ? 6500 : 3500,
  );
}

export function confirmAction(title, message, label = "Continue") {
  const dialog = document.querySelector("#confirm-dialog");
  const accept = document.querySelector("#confirm-accept");
  const cancelButton = document.querySelector("#confirm-cancel");
  document.querySelector("#confirm-title").textContent = title;
  document.querySelector("#confirm-message").textContent = message;
  accept.textContent = label;
  return new Promise((resolve) => {
    const close = (answer) => {
      dialog.close();
      accept.removeEventListener("click", yes);
      cancelButton.removeEventListener("click", no);
      dialog.removeEventListener("cancel", cancel);
      resolve(answer);
    };
    const yes = () => close(true);
    const no = () => close(false);
    const cancel = (event) => {
      event.preventDefault();
      close(false);
    };
    accept.addEventListener("click", yes);
    cancelButton.addEventListener("click", no);
    dialog.addEventListener("cancel", cancel);
    dialog.showModal();
    cancelButton.focus();
  });
}
