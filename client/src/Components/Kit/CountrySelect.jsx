import * as React from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Autocomplete from "@mui/material/Autocomplete";
import countriesList from "../../resources/countries.json";

export default function CountrySelect(props) {
  const [value, setValue] = React.useState(null);
  const [countries, setCountries] = React.useState(countriesList);
  const inputRef = React.useRef(null);

  React.useEffect(() => {
    props.default && setValue(props.default);
  }, [props.default]);

  React.useEffect(() => {
    if (props.required && inputRef.current) {
      inputRef.current.setAttribute("required", "");
    }
  }, [props.required]);

  if (countries.length > 0) {
    return (
      <Autocomplete
        size={props.size}
        id="country-select-demo"
        fullWidth
        required={props.required}
        options={countries}
        autoHighlight
        getOptionLabel={(option) => option?.label}
        isOptionEqualToValue={(option, value) => option?.code === value?.code}
        value={value}
        renderOption={(props, option) => (
          <Box
            component="li"
            sx={{
              "& > img": {
                mr: 2,
                flexShrink: 0,
              },
            }}
            {...props}
          >
            <img
              loading="lazy"
              width="20"
              src={`https://flagcdn.com/w20/${option.code.toLowerCase()}.png`}
              srcSet={`https://flagcdn.com/w40/${option.code.toLowerCase()}.png 2x`}
              alt=""
            />
            {option?.label}
          </Box>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            required={props.required}
            label={props.label || "Country"}
            inputRef={inputRef}
            inputProps={{
              ...params.inputProps,
              autoComplete: "new-password", // disable autocomplete and autofill
            }}
          />
        )}
        onChange={(event, newValue) => {
          props.selected(newValue);
        }}
      />
    );
  }
}
