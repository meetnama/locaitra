/* eslint-disable no-use-before-define */
import React, { useState, useEffect } from "react";
import { TextField, Autocomplete } from "@mui/material";

export default function BasicSelectPerson(props) {
  const [value, setValue] = useState(props.default);

  useEffect(() => {
    if (props.default) {
      setValue(props.default);
    }
  }, [props.default]);

  useEffect(() => {}, [value]);

  return (
    <Autocomplete
      disabled={props.disabled}
      options={props.list}
      getOptionLabel={(option) => option.name?.first + " " + option.name?.last}
      renderInput={(params) => {
        console.log(params);
        return (
          <TextField {...params} label={props.label} variant={props.variant} />
        );
      }}
      size={props.size}
      onChange={(e, v) => {
        setValue(v);
        props.selected(v);
      }}
      value={value}
      fullWidth
    />
  );
}
