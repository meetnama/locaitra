export const dateFormat = (date) => {
  if (date) {
    const dateString = date.split("T")[0];
    return `${dateString}`;
  } else return "Unknown";
};

const monthsMapping = {
  "01": "January",
  "02": "February",
  "03": "March",
  "04": "April",
  "05": "May",
  "06": "June",
  "07": "July",
  "08": "August",
  "09": "September",
  10: "October",
  11: "November",
  12: "December",
};

export const dateFormatDivided = (date) => {
  if (date) {
    const dateString = date.split("T")[0];
    const year = dateString.slice(0, 4);
    const month = monthsMapping[dateString.slice(5, 7)];
    const day = dateString.slice(8);

    let newDate = {
      year,
      month,
      day,
    };
    return newDate;
  } else return {};
};

export const DDMMdateFormat = (date) => {
  if (date) {
    const dateString = date.split("T")[0];
    // const year = dateString.slice(0, 4);
    const month = monthsMapping[dateString.slice(5, 7)];
    const day = dateString.slice(8);
    return `${day} ${month}`;
  } else return "Unknown";
};

export const DDMMYYYYdateFormat = (date) => {
  if (date) {
    const dateString = date.split("T")[0];
    const year = dateString.slice(0, 4);
    const month = monthsMapping[dateString.slice(5, 7)];
    const day = dateString.slice(8);
    return `${day} ${month} ${year}`;
  } else return "Unknown";
};
