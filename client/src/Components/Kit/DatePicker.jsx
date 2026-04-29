import React from "react";
import TextField from "@mui/material/TextField";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

export default function DatePickerValue(props) {
  const [value, setValue] = React.useState();

  React.useEffect(() => {
    if (props.value) {
      setValue(props.value);
    }
  }, [props.value]);

  const handleDateChange = (newValue) => {
    console.log(newValue);
    setValue(newValue === "" ? null : newValue);
    props.selected(newValue === "" ? null : newValue);
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <DatePicker
        renderInput={(props) => <TextField {...props} fullWidth size="small" />}
        label={props.label}
        value={value || null}
        onChange={handleDateChange}
        clearable
        disabled={props.disabled}
      />
    </LocalizationProvider>
  );
}
