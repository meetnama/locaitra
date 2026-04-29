import React, { useState, useEffect } from "react";
import { TextField, Autocomplete } from "@mui/material";

export default function BasicSelect(props) {
  const [value, setValue] = useState(null);

  useEffect(() => {
    if (props.default) {
      setValue(props.default);
    }

    if (props.defaultValue) {
      setValue(props.defaultValue);
    }
  }, [props.default, props.list, props.defaultValue]);

  useEffect(() => {}, [value]);

  if (props.list?.length > 0) {
    return (
      <Autocomplete
        disabled={props.disabled}
        disableClearable={props.disableClearable}
        options={props.list}
        getOptionLabel={(option) => option.name || ""}
        isOptionEqualToValue={(option, value) => option?._id === value?._id}
        renderInput={(params) => (
          <TextField
            {...params}
            label={props.label}
            variant={props.variant}
            required={props.required}
          />
        )}
        size={props.size}
        onChange={(e, v) => {
          setValue(v);
          props.selected(v);
        }}
        value={value}
        fullWidth
        required={props.required}
      />
    );
  } else return null;
}
